package com.caradvice.controller;

import com.caradvice.service.BilvideoUrvalService;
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
 * Formen på {@code /api/bilvideo-urval}, som Elbilsladdning läser.
 *
 * @author Robert Andersson Kopler
 */
class BilvideoUrvalControllerTest {

    @Test
    void urvaletSvararPaSinAdress() throws Exception {
        BilvideoUrvalService service = mock(BilvideoUrvalService.class);
        when(service.aktuellt()).thenReturn(new BilvideoUrvalService.Urval(
                List.of(new BilvideoUrvalService.Video("-xCzo-8sPpE", "Titel", "Autogefühl", "2026-12-09", "Text")),
                List.of("UdNmU7t2-2g")));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new BilvideoUrvalController(service)).build();

        mvc.perform(get("/api/bilvideo-urval"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.videor[0].id").value("-xCzo-8sPpE"))
                .andExpect(jsonPath("$.videor[0].text").value("Text"))
                .andExpect(jsonPath("$.dolda[0]").value("UdNmU7t2-2g"));
    }
}
