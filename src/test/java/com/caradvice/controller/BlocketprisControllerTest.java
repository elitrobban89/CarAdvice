package com.caradvice.controller;

import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.service.BlocketPriceService;
import com.caradvice.service.EvSpecService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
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
    private final EvSpecService spec = mock(EvSpecService.class);
    private final BlocketprisController controller = new BlocketprisController(blocket, bagage, el, spec);

    @Test
    void kandBilFarSittPris() {
        when(el.findAllCarNames()).thenReturn(List.of("MG5 Long Range"));
        when(blocket.prisForArsmodeller("mg5 long range", null))
                .thenReturn(new BlocketPriceService.PriceRange(185_000, 239_900, 22, ""));
        assertThat(controller.pris(" mg5 long range ").getBody())
                .isEqualTo(Map.of("minKr", 185_000, "maxKr", 239_900, "annonser", 22, "ar", ""));
    }

    @Test
    void prisetGallerArenMedValtBatteri() {
        var ar = new BlocketPriceService.Arsmodeller(2019, 2021, "mg zs ev", "2019–2021", BlocketPriceService.AdFilter.NONE);
        when(el.findAllCarNames()).thenReturn(List.of("MG ZS EV 44.5 kWh"));
        when(spec.arsmodeller("MG ZS EV 44.5 kWh")).thenReturn(ar);
        when(blocket.prisForArsmodeller("MG ZS EV 44.5 kWh", ar))
                .thenReturn(new BlocketPriceService.PriceRange(129_900, 169_900, 50, ""));
        assertThat(controller.pris("MG ZS EV 44.5 kWh").getBody())
                .isEqualTo(Map.of("minKr", 129_900, "maxKr", 169_900, "annonser", 50, "ar", "2019–2021"));
    }

    @Test
    void namnetUrValjarenKannsIgen() {
        when(el.findAllCarNames()).thenReturn(List.of("MG ZS EV"));
        assertThat(controller.pris("MG ZS EV Long Range").getStatusCode().value()).isEqualTo(200);
    }

    @Test
    void elbilensPrisSattsAldrigAvLaddhybriden() {
        when(el.findAllCarNames()).thenReturn(List.of("Renault Megane E-Tech"));
        when(el.findAll()).thenReturn(List.of(new com.caradvice.model.EvSpec("Renault Megane E-Tech", 22.0, 130.0, 60.0, 450, 0, null)));
        when(blocket.fetchPriceRange("Renault Megane E-Tech", new BlocketPriceService.AdFilter(java.util.Set.of("El"), null)))
                .thenReturn(new BlocketPriceService.PriceRange(209_900, 384_800, 26, ""));
        assertThat(controller.pris("Renault Megane E-Tech").getBody())
                .isEqualTo(Map.of("minKr", 209_900, "maxKr", 384_800, "annonser", 26, "ar", ""));
    }

    @Test
    void okandBilSlasAldrigUpp() {
        assertThat(controller.pris("vad som helst").getStatusCode().value()).isEqualTo(400);
        verify(blocket, never()).prisForArsmodeller(anyString(), any());
    }

    @Test
    void utanAnnonserBlirSvaretTomt() {
        when(bagage.findAllCarNames()).thenReturn(List.of("Volvo V60"));
        assertThat(controller.pris("Volvo V60").getBody()).isEqualTo(Map.of());
    }
}
