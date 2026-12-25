package com.caradvice.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Vakten for att WordPress-sidorna gar att installera som appar. Webblasaren sager inget nar
 * nagot av det har saknas, installationsknappen uteblir bara.
 *
 * @author Robert Andersson Kopler
 */
class AppInstallTest {

    private static final Path STATIC = Path.of("src/main/resources/static");

    /** getCorsConfigurations ar protected i Spring. */
    private static class OppetRegister extends CorsRegistry {
        Map<String, CorsConfiguration> alla() {
            return getCorsConfigurations();
        }
    }

    @ParameterizedTest
    @CsvSource({
            "caradvice, /bilradgivning, car-advice-main.js",
            "evladd, /elbilsladdning, ev-charging.js",
            "branslekostnad, /branslekostnad-berakning, bensinkostnad.js"
    })
    void sidanHarManifestIkonerOchLaddare(String id, String sida, String skript) throws Exception {
        String manifest = Files.readString(STATIC.resolve("app/" + id + ".json"));
        // Samma ursprung som sidan, annars forkastar Chrome start_url
        assertThat(manifest)
                .contains("\"start_url\": \"https://elitrobban.se" + sida + "/\"")
                .contains("\"scope\": \"https://elitrobban.se" + sida + "/\"")
                .contains("\"display\": \"standalone\"");

        Matcher ikon = Pattern.compile("/app/([\\w-]+\\.png)\",\\s*\"sizes\": \"(\\d+)x").matcher(manifest);
        int antal = 0;
        while (ikon.find()) {
            BufferedImage bild = ImageIO.read(STATIC.resolve("app/" + ikon.group(1)).toFile());
            assertThat(bild.getWidth()).as(ikon.group(1)).isEqualTo(Integer.parseInt(ikon.group(2)));
            antal++;
        }
        assertThat(antal).isEqualTo(3);
        assertThat(STATIC.resolve("app/" + id + "-180.png")).exists();

        assertThat(Files.readString(STATIC.resolve("app-install.js"))).contains("'" + sida + "': { id: '" + id + "'");
        assertThat(Files.readString(STATIC.resolve(skript))).contains("https://caradvice.onrender.com/app-install.js");
    }

    @Test
    void manifestenFarLasasFranWordPress() {
        WebConfig config = new WebConfig();
        ReflectionTestUtils.setField(config, "allowedOrigins", new String[]{"https://elitrobban.se"});
        OppetRegister register = new OppetRegister();
        config.addCorsMappings(register);

        CorsConfiguration app = register.alla().get("/app/**");
        assertThat(app).isNotNull();
        assertThat(app.checkOrigin("https://elitrobban.se")).isEqualTo("https://elitrobban.se");
        assertThat(app.checkOrigin("https://nagonannan.se")).isNull();
    }
}
