package com.caradvice.controller;

import com.caradvice.service.UpcomingInsightService;
import com.caradvice.service.VektorService;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Den öppna vektorsökningen: dolda insikter lämnas aldrig ut, gränsen för likhet gäller,
 * och taket per IP stoppar en loop innan den hinner kosta Voyage-anrop.
 *
 * @author Robert Andersson Kopler
 */
class VektorSokControllerTest {

    private final VektorService vektor = mock(VektorService.class);
    private final UpcomingInsightService kommande = mock(UpcomingInsightService.class);
    private final VektorSokController controller = new VektorSokController(vektor, kommande);

    private static VektorService.Traff traff(String id, String bil, double likhet) {
        return new VektorService.Traff("insikt", id, bil, "elbil", bil + ". En insikt.", likhet, 0.03);
    }

    private static MockHttpServletRequest fran(String ip) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr(ip);
        return r;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> traffar(ResponseEntity<?> svar) {
        return (List<Map<String, Object>>) ((Map<String, Object>) svar.getBody()).get("traffar");
    }

    @Test
    void doldaInsikterOchDeUnderGransenLamnasInteUt() {
        when(vektor.aktiv()).thenReturn(true);
        when(kommande.hiddenIds()).thenReturn(Set.of(2L));
        when(kommande.doldaIds()).thenReturn(Set.of(3L));
        when(vektor.sok(eq("batteri vinter"), eq("insikt"), eq("elbil"), anyInt())).thenReturn(List.of(
                traff("1", "Kia EV6", 0.71), traff("2", "Kommande bil", 0.70),
                traff("3", "Skräprad", 0.69), traff("4", "Tesla Model 3", 0.41)));

        ResponseEntity<?> svar = controller.sok("batteri vinter", "insikt", "Elbil", 5, 0.5, fran("1.1.1.1"));

        assertThat(svar.getStatusCode().value()).isEqualTo(200);
        List<Map<String, Object>> t = traffar(svar);
        assertThat(t).extracting(m -> m.get("bil")).containsExactly("Kia EV6");
        assertThat(t.getFirst()).containsEntry("likhet", 0.71).doesNotContainKey("kallaId");
    }

    @Test
    void allaOrdenRackerAvenUnderGransen() {
        when(vektor.aktiv()).thenReturn(true);
        when(vektor.sok(eq("rost"), eq("insikt"), isNull(), anyInt())).thenReturn(List.of(
                new VektorService.Traff("insikt", "1", "Volkswagen Passat", null, "Rost i trösklar.", 0.21, 0.03, 1.0),
                new VektorService.Traff("insikt", "2", "Audi A3", null, "Något annat.", 0.21, 0.02, 0.5)));

        assertThat(traffar(controller.sok("rost", "insikt", null, 5, 0.5, fran("1.1.1.1"))))
                .extracting(m -> m.get("bil")).containsExactly("Volkswagen Passat");
    }

    @Test
    void bilsokningenFiltrerarInteBortNagot() {
        when(vektor.aktiv()).thenReturn(true);
        when(kommande.hiddenIds()).thenReturn(Set.of(1L));
        when(vektor.sok(anyString(), eq("bil"), isNull(), anyInt())).thenReturn(List.of(
                new VektorService.Traff("bil", "ice:Volkswagen Golf 2.0 TDI", "Volkswagen Golf 2.0 TDI", "diesel",
                        "Volkswagen Golf 2.0 TDI. snål", 0.66, 0.03)));

        ResponseEntity<?> svar = controller.sok("snål golf diesel", "bil", " ", 3, 0.5, fran("1.1.1.1"));

        assertThat(traffar(svar)).extracting(m -> m.get("bil")).containsExactly("Volkswagen Golf 2.0 TDI");
    }

    @Test
    void felaktigFragaEllerKallaGer400UtanAnrop() {
        assertThat(controller.sok(" a ", "insikt", null, 5, 0.5, fran("1.1.1.1")).getStatusCode().value()).isEqualTo(400);
        assertThat(controller.sok("x".repeat(301), "insikt", null, 5, 0.5, fran("1.1.1.1")).getStatusCode().value()).isEqualTo(400);
        assertThat(controller.sok("elbil", "allt", null, 5, 0.5, fran("1.1.1.1")).getStatusCode().value()).isEqualTo(400);
        verify(vektor, never()).sok(any(), any(), any(), anyInt());
    }

    @Test
    void avstangdSokningSvararTomtMedAktivFalse() {
        when(vektor.aktiv()).thenReturn(false);
        ResponseEntity<?> svar = controller.sok("elbil", "insikt", null, 5, 0.5, fran("1.1.1.1"));
        assertThat(svar.getStatusCode().value()).isEqualTo(200);
        assertThat(traffar(svar)).isEmpty();
    }

    @Test
    void taketPerIpOchMinut() {
        long nu = 1_800_000_000_000L;
        for (int i = 0; i < VektorSokController.MAX_PER_MINUT; i++) {
            assertThat(controller.slapperIgenom("9.9.9.9", nu)).isTrue();
        }
        assertThat(controller.slapperIgenom("9.9.9.9", nu)).isFalse();
        assertThat(controller.slapperIgenom("8.8.8.8", nu)).isTrue();      // en annan IP påverkas inte
        assertThat(controller.slapperIgenom("9.9.9.9", nu + 60_000)).isTrue(); // nästa minut
    }

    @Test
    void taketPerTimmeGallerAllaTillsammans() {
        long nu = 1_800_000_000_000L - (1_800_000_000_000L % 3_600_000L);
        for (int i = 0; i < VektorSokController.MAX_PER_TIMME; i++) {
            assertThat(controller.slapperIgenom("ip" + (i / VektorSokController.MAX_PER_MINUT), nu)).isTrue();
        }
        assertThat(controller.slapperIgenom("ny", nu)).isFalse();
        assertThat(controller.slapperIgenom("ny", nu + 3_600_000L)).isTrue();
    }
}
