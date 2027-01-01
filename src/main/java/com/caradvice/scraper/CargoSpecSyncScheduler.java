package com.caradvice.scraper;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** @author Robert Andersson Kopler */
@Component
public class CargoSpecSyncScheduler {

    private static final Logger log = LoggerFactory.getLogger(CargoSpecSyncScheduler.class);
    private final CargoSpecSyncService service;
    private final AutoDataCargoFillService autoDataFill;
    private final JobStatusService jobStatus;

    public CargoSpecSyncScheduler(CargoSpecSyncService service, AutoDataCargoFillService autoDataFill,
                                  JobStatusService jobStatus) {
        this.service = service;
        this.autoDataFill = autoDataFill;
        this.jobStatus = jobStatus;
    }

    // Andra ledet i NattkedjanScheduler, direkt efter ev-specs — har inget eget klockslag längre
    public void dailySync() {
        log.info("Daily CargoSpec sync triggered");
        // trackDetailed, inte track: de tre delarna måste stå var för sig i scrape-status,
        // annars går "0 volymer, 5 nya namn" inte att skilja från "5 volymer, 0 nya namn".
        // Se JobStatusService.Utfall för natten som gjorde skillnaden omöjlig att avgöra.
        int added = jobStatus.trackDetailed(JobStatusService.JOB_CARGO_SPECS, () -> {
            int nya = service.syncCarNames();
            // Namnen kommer från Bilweb och täcker hela marknaden, volymerna från ev-database
            // som bara har elbilar. auto-data fyller resten — och körs efter namnhämtningen så
            // att nattens nya bilar kan få sin volym direkt.
            int fyllda = autoDataFill.fyllSaknadeVolymer();
            // Efter bagaget: sidcachen är varm för just de modeller vi nyss besökt, så
            // generationsåret blir nästan gratis för dem. Se IceGenerationService för varför
            // bara årtalet hämtas och inte hela motorutbudet.
            int generationer = autoDataFill.fyllGenerationsar();
            log.info("Daily CargoSpec sync: {} nya bilnamn, {} bagagevolymer, {} generationsår ifyllda",
                    nya, fyllda, generationer);
            // "av K kvar" skiljer en avbetad front (0 av 0, friskt) från en trasig hämtning
            // (0 av 400) — sammanfattningsraderna är INFO och syns inte i /api/admin/logg.
            return new JobStatusService.Utfall(nya + fyllda + generationer,
                    "nya bilnamn: " + nya
                            + ", bagagevolymer: " + fyllda + " av " + autoDataFill.senastKvarBagage() + " kvar"
                            // Omprövningar av utgångna nej flyttar inte bagageMissar (raden skrivs
                            // om), så utan talet såg en avbetad front ut som en död källa. Se 11-23.
                            + " (" + autoDataFill.senastOmprovningarBagage() + " omprövningar"
                            // Utan talet såg en spärrad källa ut som en avbetad lista. Se 2026-12-27.
                            + (autoDataFill.senastHamtningsfelBagage() > 0
                                    ? ", " + autoDataFill.senastHamtningsfelBagage() + " hämtningsfel: auto-data nås inte" : "")
                            + ")"
                            + ", generationsår: " + generationer + " av " + autoDataFill.senastKvarGenerationer() + " kvar");
        });
        log.info("Daily CargoSpec sync finished — {} rader berörda", added);
    }
}
