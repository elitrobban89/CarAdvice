package com.caradvice.service;

import com.caradvice.model.User;
import com.stripe.param.checkout.SessionCreateParams.SavedPaymentMethodOptions.AllowRedisplayFilter;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Den som betalat förut ska mötas av sitt sparade kort i kassan: Stripe-kunden skickas i
 * stället för e-postadressen, och kassan får visa kort som sparats av en prenumeration.
 *
 * @author Robert Andersson Kopler
 */
class StripeServiceSessionParamsTest {

    private final StripeService service = new StripeService(null);

    private static User anvandare() {
        User u = new User("test@example.com", "hash");
        u.setSessionToken("tok");
        return u;
    }

    @Test
    void forstaKopetGarPaEpostadressen() {
        var p = service.sessionParams(anvandare(), "elbilsladdning", null);
        assertThat(p.getCustomerEmail()).isEqualTo("test@example.com");
        assertThat(p.getCustomer()).isNull();
        assertThat(p.getSavedPaymentMethodOptions()).isNull();
        assertThat(p.getCancelUrl()).endsWith("/cancel.html?from=elbilsladdning");
    }

    @Test
    void aterkommandeKundFarSittSparadeKort() {
        var p = service.sessionParams(anvandare(), null, "cus_123");
        assertThat(p.getCustomer()).isEqualTo("cus_123");
        // Stripe tillåter inte både customer och customer_email
        assertThat(p.getCustomerEmail()).isNull();
        assertThat(p.getSavedPaymentMethodOptions().getAllowRedisplayFilters())
                .containsExactlyInAnyOrder(AllowRedisplayFilter.ALWAYS, AllowRedisplayFilter.LIMITED,
                        AllowRedisplayFilter.UNSPECIFIED);
    }
}
