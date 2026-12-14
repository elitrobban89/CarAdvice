package com.caradvice.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kassan skickar tillbaka till success/cancel.html med appen besökaren kom från, så att
 * tillbaka-knappen där går till rätt app. Värdet hamnar i Stripes redirect-URL och får därför
 * bara vara ett av de kända namnen.
 *
 * @author Robert Andersson Kopler
 */
class StripeServiceReturParamTest {

    @Test
    void kandaAppar() {
        assertThat(StripeService.returParam("elbilsladdning")).isEqualTo("from=elbilsladdning");
        assertThat(StripeService.returParam("bransle")).isEqualTo("from=bransle");
        assertThat(StripeService.returParam("bilradgivning")).isEqualTo("from=bilradgivning");
    }

    @Test
    void okantEllerSaknatGerIngenParameter() {
        assertThat(StripeService.returParam(null)).isEmpty();
        assertThat(StripeService.returParam("")).isEmpty();
        assertThat(StripeService.returParam("https://evil.example")).isEmpty();
        assertThat(StripeService.returParam("elbilsladdning&x=1")).isEmpty();
    }
}
