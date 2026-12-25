package com.caradvice.controller;

import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.service.BlocketPriceService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Prov för det publika Blocketpriset.
 *
 * @author Robert Andersson Kopler
 */
class BlocketprisControllerTest {

    private final BlocketPriceService blocket = mock(BlocketPriceService.class);
    private final CargoSpecRepository bagage = mock(CargoSpecRepository.class);
    private final EvSpecRepository el = mock(EvSpecRepository.class);
    private final BlocketprisController controller = new BlocketprisController(blocket, bagage, el);

    @Test
    void kandBilFarSittPris() {
        when(el.findAllCarNames()).thenReturn(List.of("MG5 Long Range"));
        when(blocket.fetchPriceRange("mg5 long range"))
                .thenReturn(new BlocketPriceService.PriceRange(185_000, 239_900, 22, ""));
        assertThat(controller.pris(" mg5 long range ").getBody())
                .isEqualTo(Map.of("minKr", 185_000, "maxKr", 239_900, "annonser", 22));
    }

    @Test
    void namnetUrValjarenKannsIgen() {
        when(el.findAllCarNames()).thenReturn(List.of("MG ZS EV"));
        assertThat(controller.pris("MG ZS EV Long Range").getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void okandBilSlasAldrigUpp() {
        assertThat(controller.pris("vad som helst").getStatusCode().value()).isEqualTo(400);
        verify(blocket, never()).fetchPriceRange(anyString());
    }

    @Test
    void utanAnnonserBlirSvaretTomt() {
        when(bagage.findAllCarNames()).thenReturn(List.of("Volvo V60"));
        assertThat(controller.pris("Volvo V60").getBody()).isEqualTo(Map.of());
    }
}
