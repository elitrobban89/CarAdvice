package com.caradvice.service;

import com.caradvice.model.CarPreferences;
import com.caradvice.model.ExpertInsight;
import com.caradvice.repository.ExpertInsightRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

/**
 * Hur vektorsökningen ändrar urvalet av insikter: mest lik först i rekommendationen (plus en
 * slumpad plats), och allmänna insikter i chatten bara när de liknar frågan tillräckligt.
 * Vektorsökningen är låtsad, så provet rör varken Voyage eller databasen.
 *
 * @author Robert Andersson Kopler
 */
@ExtendWith(MockitoExtension.class)
class ExpertInsightVektorTest {

    @Mock
    private ExpertInsightRepository repo;
    @Mock
    private EvSpecService evSpecService;
    @Mock
    private UpcomingInsightService upcomingService;

    /** Låtsad vektorsökning med förbestämda likheter. */
    static class LatsadVektor extends VektorService {
        final Map<String, Double> likhet = new HashMap<>();

        LatsadVektor() {
            super(null, new EmbeddingService("", "prov"));
        }

        @Override
        public boolean aktiv() {
            return true;
        }

        @Override
        public Map<String, Double> likhetFor(String fraga, String kalla, Collection<String> kallaIds) {
            Map<String, Double> ut = new HashMap<>();
            for (String id : kallaIds) if (likhet.containsKey(id)) ut.put(id, likhet.get(id));
            return ut;
        }

        @Override
        public List<Traff> sok(String fraga, String kalla, String drivmedel, int antal) {
            List<Traff> ut = new ArrayList<>();
            likhet.entrySet().stream()
                    .sorted((a, b) -> Double.compare(b.getValue(), a.getValue()))
                    .forEach(e -> ut.add(new Traff(kalla, e.getKey(), null, null, "", e.getValue(), e.getValue())));
            return ut.subList(0, Math.min(antal, ut.size()));
        }
    }

    private ExpertInsightService service(LatsadVektor vektor) {
        ExpertInsightService s = new ExpertInsightService(repo, evSpecService, upcomingService, new KategoriVaktStats());
        s.vektor = vektor;
        return s;
    }

    private static ExpertInsight insikt(long id, String make, String text) {
        ExpertInsight i = new ExpertInsight("Bilexpert", make, null, "elbil", "suv", text, null);
        try {
            var f = ExpertInsight.class.getDeclaredField("id");
            f.setAccessible(true);
            f.set(i, id);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
        return i;
    }

    @Test
    void rekommendationenTarDeMestLikaForstOchEnSlumpad() {
        List<ExpertInsight> alla = new ArrayList<>();
        for (long id = 1; id <= 8; id++) alla.add(insikt(id, null, "insikt-" + id));
        when(repo.findByCategoryIgnoreCaseOrFuelTypeIgnoreCase("suv", "elbil")).thenReturn(alla);
        LatsadVektor v = new LatsadVektor();
        for (long id = 1; id <= 8; id++) v.likhet.put(String.valueOf(id), id / 10.0); // 8 mest lik

        CarPreferences prefs = new CarPreferences(300_000, "suv", true, 15_000, "pendling", 4, false,
                "el", "automat", "kop", null, null);
        String kontext = service(v).buildExpertContext(prefs);

        // De fyra mest lika i ordning, sedan en slumpad bland resten
        assertThat(kontext.indexOf("insikt-8")).isLessThan(kontext.indexOf("insikt-7"));
        assertThat(kontext.indexOf("insikt-7")).isLessThan(kontext.indexOf("insikt-6"));
        assertThat(kontext.indexOf("insikt-6")).isLessThan(kontext.indexOf("insikt-5"));
        long antal = alla.stream().filter(i -> kontext.contains(i.getInsight())).count();
        assertThat(antal).isEqualTo(ExpertInsightService.MAX_RECOMMEND_INSIGHTS);
    }

    @Test
    void chattenTarMedAllmannaInsikterBaraOmDeLiknarFragan() {
        ExpertInsight batteri = insikt(10, null, "Batterihälsan bör vara minst 80 procent.");
        ExpertInsight diesel = insikt(11, null, "Diesel lönar sig över 2 000 mil.");
        when(repo.findAll()).thenReturn(List.of(batteri, diesel));
        LatsadVektor v = new LatsadVektor();
        v.likhet.put("10", 0.72);
        v.likhet.put("11", 0.31);

        String kontext = service(v).buildChatExpertContext(List.of("hur länge håller batteriet?"));

        assertThat(kontext).contains("Batterihälsan");
        assertThat(kontext).doesNotContain("Diesel");
    }

    @Test
    void fragaUtanMarkeFarBilinsikterOverDenHogreGransen() {
        ExpertInsight subaru = insikt(30, "Subaru", "Subaru-snö: fyrhjulsdriften gör den bäst i snö.");
        ExpertInsight yaris = insikt(31, "Toyota", "Toyota-snö: klarade snötestet bäst av tre.");
        ExpertInsight clio = insikt(32, "Renault", "Renault-växel: manuell låda och liten motor.");
        ExpertInsight vinterdack = insikt(33, null, "Allmänt-vinter: dubbdäck ger bäst grepp på is.");
        when(repo.findAll()).thenReturn(List.of(subaru, yaris, clio, vinterdack));
        LatsadVektor v = new LatsadVektor();
        v.likhet.put("30", 0.62);
        v.likhet.put("31", 0.60);
        v.likhet.put("32", 0.57); // över allmänna gränsen men under bilgränsen
        v.likhet.put("33", 0.56);

        String kontext = service(v).buildChatExpertContext(List.of("vilken bil är bäst i snö?"));

        assertThat(kontext).contains("Subaru-snö", "Toyota-snö", "Allmänt-vinter");
        assertThat(kontext).doesNotContain("Renault-växel");
        assertThat(kontext.indexOf("Subaru-snö")).isLessThan(kontext.indexOf("Toyota-snö"));
    }

    @Test
    void ordtraffFoljerMedIChattenAvenMedLagLikhetOchOrdningenBehalls() {
        when(repo.findAll()).thenReturn(List.of(insikt(50, "Nissan", "Qashqai-rost: vaggan rostar."),
                insikt(51, "Kia", "Kia-likhet: liknar frågan."), insikt(52, "Audi", "Audi-brus.")));
        LatsadVektor v = new LatsadVektor() {
            @Override
            public List<Traff> sok(String fraga, String kalla, String drivmedel, int antal) {
                return List.of(new Traff(kalla, "50", null, null, "", 0.21, 0.03, 1.0),
                        new Traff(kalla, "51", null, null, "", 0.70, 0.02, 0),
                        new Traff(kalla, "52", null, null, "", 0.21, 0.01, 0.5));
            }
        };
        String kontext = service(v).buildChatExpertContext(List.of("vilka bilar får rost?"));

        assertThat(kontext).contains("Qashqai-rost", "Kia-likhet").doesNotContain("Audi-brus");
        assertThat(kontext.indexOf("Qashqai-rost")).isLessThan(kontext.indexOf("Kia-likhet"));
    }

    @Test
    void hogstTreBilinsikterNarFraganSaknarMarke() {
        List<ExpertInsight> alla = new ArrayList<>();
        LatsadVektor v = new LatsadVektor();
        for (long id = 40; id < 45; id++) {
            alla.add(insikt(id, "Märke" + id, "bilinsikt-" + id));
            v.likhet.put(String.valueOf(id), 0.7 + id / 1000.0);
        }
        when(repo.findAll()).thenReturn(alla);

        String kontext = service(v).buildChatExpertContext(List.of("vilken bil drar minst?"));

        assertThat(alla.stream().filter(i -> kontext.contains(i.getInsight())).count())
                .isEqualTo(ExpertInsightService.MAX_CHAT_BILINSIKTER);
    }

    @Test
    void chattenUtanVektorTarIngaAllmannaInsikter() {
        when(repo.findAll()).thenReturn(List.of(insikt(10, null, "Batterihälsan bör vara minst 80 procent.")));
        ExpertInsightService s = new ExpertInsightService(repo, evSpecService, upcomingService, new KategoriVaktStats());

        assertThat(s.buildChatExpertContext(List.of("hur länge håller batteriet?"))).isEmpty();
    }

    @Test
    void markesträffarOrdnasEfterLikhet() {
        ExpertInsight vinter = insikt(20, "Volvo", "Volvo-vinter: räckvidden sjunker i kyla.");
        ExpertInsight infotainment = insikt(21, "Volvo", "Volvo-skärm: Google-baserat infotainment.");
        when(repo.findAll()).thenReturn(List.of(infotainment, vinter));
        LatsadVektor v = new LatsadVektor();
        v.likhet.put("20", 0.8);
        v.likhet.put("21", 0.2);

        String kontext = service(v).buildChatExpertContext(List.of("hur är volvon på vintern?"));

        assertThat(kontext.indexOf("Volvo-vinter")).isLessThan(kontext.indexOf("Volvo-skärm"));
    }
}
