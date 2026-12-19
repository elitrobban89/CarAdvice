package com.caradvice.controller;

import com.caradvice.service.ElbilsnyheterService;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Formen på {@code /api/elbilsnyheter}, som elbilsappen läser.
 *
 * @author Robert Andersson Kopler
 */
class ElbilsnyheterControllerTest {

    @Test
    void nyheternaSvararPaSinAdress() throws Exception {
        ElbilsnyheterService service = mock(ElbilsnyheterService.class);
        when(service.senaste()).thenReturn(new ElbilsnyheterService.Nyheter("2026-12-19T10:00:00Z",
                List.of(new ElbilsnyheterService.Kallstatus("CarUp", true, 1, "2026-12-19")),
                List.of(new ElbilsnyheterService.Nyhet("Rubrik", "CarUp", "https://carup.se/a/", "2026-12-19", "Laddning"))));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new ElbilsnyheterController(service)).build();

        mvc.perform(get("/api/elbilsnyheter"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nyheter[0].rubrik").value("Rubrik"))
                .andExpect(jsonPath("$.nyheter[0].amne").value("Laddning"))
                .andExpect(jsonPath("$.kallor[0].svarar").value(true));
    }
}
