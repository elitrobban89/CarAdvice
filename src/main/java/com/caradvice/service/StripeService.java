package com.caradvice.service;

import com.caradvice.model.User;
import com.caradvice.repository.UserRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.stripe.Stripe;
import com.stripe.exception.InvalidRequestException;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Customer;
import com.stripe.model.Event;
import com.stripe.model.Subscription;
import com.stripe.model.SubscriptionCollection;
import com.stripe.model.SubscriptionItem;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.SubscriptionListParams;
import com.stripe.param.SubscriptionUpdateParams;
import com.stripe.param.checkout.SessionCreateParams;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

/** @author Robert Andersson Kopler */
@Service
public class StripeService {

    private static final Logger log = LoggerFactory.getLogger(StripeService.class);
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${stripe.secret.key}")
    private String secretKey;

    @Value("${stripe.webhook.secret}")
    private String webhookSecret;

    @Value("${stripe.price.id}")
    private String priceId;

    @Value("${app.base.url}")
    private String baseUrl;

    private final UserRepository userRepo;

    public StripeService(UserRepository userRepo) {
        this.userRepo = userRepo;
    }

    /**
     * Appen besökaren kom från, som den ska tillbaka till efter kassan (se kassa-retur.js).
     * Bara kända namn släpps igenom: värdet hamnar i en URL som Stripe redirectar till.
     */
    static String returParam(String from) {
        if (from == null) return "";
        return switch (from) {
            case "elbilsladdning", "bransle", "bilradgivning" -> "from=" + from;
            default -> "";
        };
    }

    public String createCheckoutSession(User user, String from) throws Exception {
        Stripe.apiKey = secretKey;
        String customerId = user.getStripeCustomerId();
        if (customerId != null && !customerId.isBlank()) {
            try {
                return Session.create(sessionParams(user, from, customerId)).getUrl();
            } catch (InvalidRequestException e) {
                // Kunden finns inte hos Stripe (raderad, eller sparad med nycklar från det andra
                // läget, test/live). Då blir köpet en ny kund i stället för ett fel i kassan.
                if (!"customer".equals(e.getParam())) throw e;
                log.warn("Stripe-kunden {} för userId={} finns inte — kassan skapar en ny", customerId, user.getId());
            }
        }
        return Session.create(sessionParams(user, from, null)).getUrl();
    }

    /**
     * Kassans parametrar. Har användaren betalat förut skickas Stripe-kunden i stället för
     * e-postadressen, och kassan får visa kundens sparade kort — då ligger kortet förvalt och
     * köpet är ett klick. Med bara e-postadressen blev varje köp en ny kund utan sparade kort,
     * så kortet (och Link-koden) fick fyllas i varje gång.
     *
     * <p>Alla tre redisplay-värdena: kort som sparats av en prenumeration får inte
     * {@code allow_redisplay=always}, och utan filter visar kassan bara {@code always}.
     */
    SessionCreateParams sessionParams(User user, String from, String customerId) {
        return sessionParams(user, from, customerId, arTestnyckel(secretKey));
    }

    /**
     * Visas ovanför Betala-knappen i testläge. Kassan visar ett sparat kort som
     * "Sparad · Visa •••• 4242" — utan förklaring ser det ut som någons riktiga kort.
     * Raden ritas av Stripe och går inte att märka om, så förklaringen står intill knappen.
     */
    static final String DEMO_TEXT = "🧪 Demo – inga riktiga pengar dras. Det sparade kortet •••• 4242 är "
            + "Stripes testkort (4242 4242 4242 4242), inte ett riktigt kort.";

    /** Testnyckel = demo. Med en live-nyckel försvinner demotexten av sig själv. */
    static boolean arTestnyckel(String nyckel) {
        return nyckel != null && nyckel.startsWith("sk_test_");
    }

    SessionCreateParams sessionParams(User user, String from, String customerId, boolean demo) {
        String retur = returParam(from);
        SessionCreateParams.Builder b = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.SUBSCRIPTION)
                .setSuccessUrl(baseUrl + "/success.html?session_id={CHECKOUT_SESSION_ID}"
                        + (retur.isEmpty() ? "" : "&" + retur))
                .setCancelUrl(baseUrl + "/cancel.html" + (retur.isEmpty() ? "" : "?" + retur))
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setPrice(priceId)
                        .setQuantity(1L)
                        .build())
                .putMetadata("userId", String.valueOf(user.getId()))
                .putMetadata("token", user.getSessionToken());
        if (demo) {
            b.setCustomText(SessionCreateParams.CustomText.builder()
                    .setSubmit(SessionCreateParams.CustomText.Submit.builder()
                            .setMessage(DEMO_TEXT)
                            .build())
                    .build());
        }
        if (customerId != null) {
            b.setCustomer(customerId)
             .setSavedPaymentMethodOptions(SessionCreateParams.SavedPaymentMethodOptions.builder()
                     .addAllowRedisplayFilter(SessionCreateParams.SavedPaymentMethodOptions.AllowRedisplayFilter.ALWAYS)
                     .addAllowRedisplayFilter(SessionCreateParams.SavedPaymentMethodOptions.AllowRedisplayFilter.LIMITED)
                     .addAllowRedisplayFilter(SessionCreateParams.SavedPaymentMethodOptions.AllowRedisplayFilter.UNSPECIFIED)
                     .build());
        } else {
            b.setCustomerEmail(user.getEmail());
        }
        return b.build();
    }

    private LocalDateTime toLocalDateTime(Long epochSeconds) {
        if (epochSeconds == null || epochSeconds == 0) return null;
        return LocalDateTime.ofEpochSecond(epochSeconds, 0, ZoneOffset.UTC);
    }

    /** current_period_end ligger på prenumerationens items sedan Stripe API 2025-03-31 (stripe-java 29+). */
    static Long periodEnd(Subscription sub) {
        if (sub == null || sub.getItems() == null || sub.getItems().getData() == null) return null;
        return sub.getItems().getData().stream()
                .map(SubscriptionItem::getCurrentPeriodEnd)
                .filter(t -> t != null && t > 0)
                .max(Long::compare)
                .orElse(null);
    }

    /** Samma sak för rå webhook-JSON: äldre API-versioner har fältet på prenumerationen, nyare på items. */
    static long periodEnd(JsonNode subscription) {
        long ts = subscription.path("current_period_end").asLong(0);
        for (JsonNode item : subscription.path("items").path("data")) {
            ts = Math.max(ts, item.path("current_period_end").asLong(0));
        }
        return ts;
    }

    public void handleWebhook(String payload, String sigHeader) throws Exception {
        Stripe.apiKey = secretKey;

        Event event;
        try {
            event = Webhook.constructEvent(payload, sigHeader, webhookSecret);
        } catch (SignatureVerificationException e) {
            throw new RuntimeException("Ogiltig webhook-signatur");
        }

        String type = event.getType();
        log.info("Stripe webhook received: {}", type);

        // Parse raw JSON — works regardless of API version mismatch
        JsonNode data = mapper.readTree(payload).path("data").path("object");

        switch (type) {
            case "checkout.session.completed" -> {
                String userIdStr = data.path("metadata").path("userId").asString(null);
                String customerId = data.path("customer").asString(null);
                String subscriptionId = data.path("subscription").asString(null);
                log.info("checkout.session.completed — userId={} customerId={} subscriptionId={}", userIdStr, customerId, subscriptionId);
                if (userIdStr != null && customerId != null) {
                    LocalDateTime endsAt = fetchSubscriptionEnd(subscriptionId);
                    final String cid = customerId;
                    final LocalDateTime ea = endsAt;
                    userRepo.findById(Long.parseLong(userIdStr)).ifPresentOrElse(u -> {
                        u.setStripeCustomerId(cid);
                        u.setSubscriptionStatus("active");
                        if (ea != null) u.setSubscriptionEndsAt(ea);
                        if (u.getSubscriptionStartedAt() == null) u.setSubscriptionStartedAt(LocalDateTime.now(ZoneOffset.UTC));
                        userRepo.save(u);
                        log.info("Activated subscription for userId={}", u.getId());
                    }, () -> log.warn("User not found for userId={}", userIdStr));
                }
            }
            case "customer.subscription.created", "customer.subscription.resumed", "invoice.payment_succeeded" -> {
                String customerId = data.path("customer").asString(null);
                long periodEnd = periodEnd(data);
                LocalDateTime endsAt = toLocalDateTime(periodEnd > 0 ? periodEnd : null);
                log.info("{} — customerId={} endsAt={}", type, customerId, endsAt);
                activateByCustomerId(customerId, endsAt);
            }
            case "customer.subscription.updated" -> {
                String customerId = data.path("customer").asString(null);
                boolean cancelAtEnd = data.path("cancel_at_period_end").asBoolean(false);
                // Periodslutet (på prenumerationen eller dess items); cancel_at som reserv
                long endTs = periodEnd(data);
                if (endTs == 0) endTs = data.path("cancel_at").asLong(0);
                LocalDateTime endsAt = toLocalDateTime(endTs > 0 ? endTs : null);
                log.info("subscription.updated — customerId={} cancelAtEnd={} endsAt={}", customerId, cancelAtEnd, endsAt);
                if (customerId != null) {
                    userRepo.findByStripeCustomerId(customerId).ifPresent(u -> {
                        u.setCancelAtPeriodEnd(cancelAtEnd);
                        if (endsAt != null) u.setSubscriptionEndsAt(endsAt);
                        userRepo.save(u);
                    });
                }
            }
            case "customer.subscription.deleted", "customer.subscription.paused" -> {
                String customerId = data.path("customer").asString(null);
                log.info("{} — customerId={}", type, customerId);
                if (customerId != null) {
                    userRepo.findByStripeCustomerId(customerId).ifPresent(u -> {
                        u.setSubscriptionStatus("inactive");
                        u.setCancelAtPeriodEnd(false);
                        userRepo.save(u);
                        log.info("Deactivated subscription for user={}", u.getEmail());
                    });
                }
            }
        }
    }

    public void reactivateSubscription(User user) throws Exception {
        Stripe.apiKey = secretKey;
        if (user.getStripeCustomerId() == null) throw new RuntimeException("Ingen aktiv prenumeration");
        SubscriptionCollection subs = Subscription.list(SubscriptionListParams.builder()
                .setCustomer(user.getStripeCustomerId())
                .setStatus(SubscriptionListParams.Status.ACTIVE)
                .build());
        if (subs.getData().isEmpty()) throw new RuntimeException("Ingen prenumeration att återaktivera");
        Subscription updated = subs.getData().get(0).update(SubscriptionUpdateParams.builder()
                .setCancelAtPeriodEnd(false)
                .build());
        user.setCancelAtPeriodEnd(false);
        Long periodEnd = periodEnd(updated);
        if (periodEnd != null && periodEnd > 0) user.setSubscriptionEndsAt(toLocalDateTime(periodEnd));
        userRepo.save(user);
        log.info("Subscription reactivated for user={}", user.getEmail());
    }

    public void cancelSubscription(User user) throws Exception {
        Stripe.apiKey = secretKey;
        if (user.getStripeCustomerId() == null) throw new RuntimeException("Ingen aktiv prenumeration");
        SubscriptionCollection subs = Subscription.list(SubscriptionListParams.builder()
                .setCustomer(user.getStripeCustomerId())
                .setStatus(SubscriptionListParams.Status.ACTIVE)
                .build());
        if (subs.getData().isEmpty()) throw new RuntimeException("Ingen aktiv prenumeration hittades");
        Subscription updated = subs.getData().get(0).update(SubscriptionUpdateParams.builder()
                .setCancelAtPeriodEnd(true)
                .build());
        user.setCancelAtPeriodEnd(true);
        Long cancelAt = updated.getCancelAt();
        if (cancelAt != null && cancelAt > 0) user.setSubscriptionEndsAt(toLocalDateTime(cancelAt));
        userRepo.save(user);
        log.info("Subscription set to cancel at period end for user={}", user.getEmail());
    }

    private LocalDateTime fetchSubscriptionEnd(String subscriptionId) {
        if (subscriptionId == null) return null;
        try {
            Subscription sub = Subscription.retrieve(subscriptionId);
            return toLocalDateTime(periodEnd(sub));
        } catch (Exception e) {
            log.warn("Could not fetch subscription {}: {}", subscriptionId, e.getMessage());
            return null;
        }
    }

    private void activateByCustomerId(String customerId, LocalDateTime endsAt) {
        if (customerId == null) return;
        Optional<User> userOpt = userRepo.findByStripeCustomerId(customerId);
        if (userOpt.isEmpty()) {
            log.info("No user by stripeCustomerId={}, trying email lookup", customerId);
            try {
                Customer customer = Customer.retrieve(customerId);
                String email = customer.getEmail();
                log.info("Stripe customer email={}", email);
                if (email != null) userOpt = userRepo.findByEmail(email.toLowerCase());
            } catch (Exception e) {
                log.error("Failed to retrieve Stripe customer {}: {}", customerId, e.getMessage());
            }
        }
        if (userOpt.isPresent()) {
            User u = userOpt.get();
            u.setStripeCustomerId(customerId);
            u.setSubscriptionStatus("active");
            if (endsAt != null) u.setSubscriptionEndsAt(endsAt);
            if (u.getSubscriptionStartedAt() == null) u.setSubscriptionStartedAt(LocalDateTime.now(ZoneOffset.UTC));
            userRepo.save(u);
            log.info("Subscription activated for user={}", u.getEmail());
        } else {
            log.warn("Could not find user for customerId={}", customerId);
        }
    }
}
