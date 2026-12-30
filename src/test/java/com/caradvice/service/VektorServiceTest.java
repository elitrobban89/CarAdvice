package com.caradvice.service;

import com.caradvice.model.CarPreferences;
import com.caradvice.model.ExpertInsight;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Texterna som blir vektorer, och sökprofilen. Inga anrop till Voyage eller databasen.
 *
 * @author Robert Andersson Kopler
 */
class VektorServiceTest {

    private static CarPreferences prefs(String kategori, String drivmedel, int passagerare, Integer bagage) {
        return new CarPreferences(300_000, kategori, true, 15_000, "pendling och semesterresor", passagerare,
                false, drivmedel, "automat", "kop", 6, bagage);
    }

    @Test
    void profilenBeskriverBehovetIOrd() {
        String p = VektorService.profil(prefs("suv", "el", 5, 500));
        assertTrue(p.startsWith("Söker bil: "), p);
        assertTrue(p.contains("elbil"), "drivmedlet i tabellens stavning: " + p);
        assertTrue(p.contains("plats för 5 personer"), p);
        assertTrue(p.contains("minst 500 liter bagage"), p);
        assertTrue(p.contains("kör 1500 mil per år"), p);
        assertTrue(p.contains("laddbox hemma"), p);
        assertTrue(p.contains("budget runt 300000 kr"), p);
    }

    @Test
    void spelarIngenRollGerInget() {
        CarPreferences p = prefs("suv", "spelar ingen roll", 4, null);
        assertNull(VektorService.drivmedelFilter(p));
        assertFalse(VektorService.profil(p).contains("spelar ingen roll"));
    }

    @Test
    void artighetsordArIngenOrdfraga() {
        assertEquals("", VektorService.sokord("Tack"));
        assertEquals("", VektorService.sokord("hej"));
        assertEquals("rost på Tackla", VektorService.sokord("hej rost på Tackla")); // bara hela ord
        assertEquals("barn krocksäkerhet", VektorService.sokord("barnsäkerhet"));
        assertEquals("barnvagn", VektorService.sokord("barnvagn"));
        assertEquals(400, VektorService.sokord("x".repeat(900)).length());
    }

    @Test
    void ordenUrProfilenHarIngaSiffrorEllerBudget() {
        assertEquals("suv elbil pendling och semesterresor stort bagage", VektorService.profilord(prefs("suv", "el", 5, 500)));
    }

    @Test
    void vektorLiteralHarPunktOchHakparenteser() {
        assertEquals("[0.5,-1.25,0.0]", VektorService.vektorLiteral(List.of(0.5, -1.25, 0.0)));
    }

    @Test
    void hashBytsNarModellenBytsUt() {
        String a = VektorService.hash("voyage-4", "text");
        assertEquals(64, a.length());
        assertEquals(a, VektorService.hash("voyage-4", "text"));
        assertNotEquals(a, VektorService.hash("voyage-4-lite", "text"));
        assertNotEquals(a, VektorService.hash("voyage-4", "text2"));
    }

    @Test
    void elbilsprofilenOversatterSiffrorTillOrd() {
        String t = VektorIndexerare.elbilsprofil("Kia EV9", "SUV", 99.8, 505, 210.0, 11.0, 799_000, 828);
        assertTrue(t.startsWith("Kia EV9: elbil, suv"), t);
        assertTrue(t.contains("räckvidd 505 km"), t);
        assertTrue(t.contains("lång räckvidd"), t);
        assertTrue(t.contains("snabbladdning"), t);
        assertTrue(t.contains("stort bagage"), t);
        assertTrue(t.contains("batteri 99.8 kWh"), t);
    }

    @Test
    void motorprofilenSagerOmBilenArSnal() {
        String snal = VektorIndexerare.motorprofil("Toyota Corolla 1.8 Hybrid", "hybrid", 0.45, 361);
        assertTrue(snal.contains("snål och billig i drift"), snal);
        String torstig = VektorIndexerare.motorprofil("Volvo XC90 B6", "bensin", 0.95, null);
        assertTrue(torstig.contains("törstig"), torstig);
        assertFalse(torstig.contains("bagage"), torstig);
    }

    @Test
    void insiktstextenBorjarMedBilen() {
        ExpertInsight i = new ExpertInsight("Bilexpert", "Volvo", "EX30", "elbil", "smaabil",
                "Kort räckvidd vintertid.", 7);
        assertEquals("Volvo EX30. (elbil, smaabil) Kort räckvidd vintertid.", VektorIndexerare.insiktstext(i));
    }

    @Test
    void elbilStarBaraEnGangNarKategorinArSammaSomDrivmedlet() {
        ExpertInsight i = new ExpertInsight("Bilexpert", "Nissan", "Leaf", "elbil", "Elbil",
                "Batteriet håller längre än väntat.", 7);
        assertEquals("Nissan Leaf. (elbil) Batteriet håller längre än väntat.", VektorIndexerare.insiktstext(i));
    }

    @Test
    void avstangdUtanNyckel() {
        EmbeddingService utan = new EmbeddingService("", "voyage-4");
        VektorService v = new VektorService(null, utan);
        v.ensureTable(); // rör inte databasen utan nyckel
        assertFalse(v.aktiv());
        assertTrue(v.sok("elbil", VektorService.KALLA_INSIKT, null, 5).isEmpty());
        assertTrue(v.likhetFor("elbil", VektorService.KALLA_INSIKT, List.of("1")).isEmpty());
    }
}
