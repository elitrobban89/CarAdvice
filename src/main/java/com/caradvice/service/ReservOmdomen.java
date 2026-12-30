package com.caradvice.service;

import java.util.HashMap;
import java.util.Map;

/**
 * Omdömet om körkänsla och driftsäkerhet på de bilar {@link GroqService#fyllTillTre} fyller på med.
 *
 * <p>Övriga kort får sitt omdöme av AI:n. Ett eget anrop för de påfyllda hade gjort sökningen
 * långsammare, och texten hade saknats när AI-tjänsten är full. Omdömena hålls allmänna och utan
 * siffror, eftersom samma text gäller flera årsmodeller.
 *
 * @author Robert Andersson Kopler
 */
final class ReservOmdomen {

    private ReservOmdomen() {}

    private static final Map<String, String> TEXT = new HashMap<>();

    static {
        TEXT.put("Kia Niro Hybrid", "Lättkörd och snål med hög sittställning. Driftsäkerheten har gott rykte, och garantin är lång om servicen är skött.");
        TEXT.put("Suzuki Swace", "Kombi med samma teknik som Toyota Corolla, lugn och snål i vardagen. Hybridsystemet är beprövat.");
        TEXT.put("Honda CR-V", "Rymlig och bekväm, mer avslappnad än sportig. Hybridtekniken har gott rykte, men kontrollera servicehistoriken.");
        TEXT.put("Honda HR-V", "Lättkörd i stan med smart baksäte som går att fälla upp. Motorn låter vid hård acceleration.");
        TEXT.put("Honda Civic", "Stadig och rolig på kurvig väg för en så snål bil. Hybridtekniken har gott rykte om sig.");
        TEXT.put("Toyota Yaris Cross", "Smidig i stan med lite högre sittställning än Yaris. Hybridsystemet är beprövat och driftsäkert.");
        TEXT.put("Renault Arkana", "Mjuk och bekväm med coupélik bakdel. Provkör växlingarna i låg fart, de kan kännas ryckiga.");
        TEXT.put("Renault Austral", "Bekväm och tyst med modern förarplats. Provkör hybriden, växlingarna kan kännas tveksamma ibland.");
        TEXT.put("Lexus UX", "Tyst och välbyggd med beprövad hybridteknik. Baksätet och bagaget är mindre än hos konkurrenterna.");
        TEXT.put("Nissan Juke", "Pigg i stan och lätt att parkera. Hybriden kan kännas tveksam vid växling, så provkör den.");
        TEXT.put("MG5", "Mjuk och lättkörd kombi som är mer praktisk än rolig. Drivlinan är enkel, men kontrollera bromsar och servicehistorik på begagnade exemplar.");
        TEXT.put("MG4", "Pigg och välbalanserad med bakhjulsdrift, ovanligt trevlig att köra i sin prisklass. Se till att bilen har fått de senaste mjukvaruuppdateringarna.");
        TEXT.put("MG ZS EV", "Mjuk och bekväm i stan, men gungigare än en lägre bil på kurviga vägar. Enkel teknik, men kontrollera att garantin och servicen är i ordning.");
        TEXT.put("Skoda Enyaq", "Tyst, bekväm och lugn på långresan. Ett tryggt begagnatköp, men tidiga bilar ska ha fått sina mjukvaruuppdateringar.");
        TEXT.put("Skoda Enyaq Coupe", "Samma tysta och bekväma gång som vanliga Enyaq, med lägre taklinje. Kontrollera att mjukvaran är uppdaterad på tidiga bilar.");
        TEXT.put("Skoda Elroq", "Lättkörd och bekväm med samma lugna väguppförande som Enyaq i ett mindre format. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Volkswagen ID.4", "Stabil och tyst på motorväg, mer bekväm än sportig. Tidiga bilar hade krångel med mjukvaran, så kontrollera att den är uppdaterad.");
        TEXT.put("Volkswagen ID.3", "Smidig i stan med liten vändradie och bakhjulsdrift. Tidiga bilar hade krångel med mjukvaran, så kontrollera att den är uppdaterad.");
        TEXT.put("Maxus Euniq 6", "Stor och välutrustad för pengarna, mer rymlig än rolig att köra. Den laddar långsamt för sitt batteri, så kontrollera också var närmaste serviceverkstad finns.");
        TEXT.put("Volkswagen e-Golf", "Kör som en vanlig Golf fast tystare, välbyggd och lättplacerad. Beprövad teknik, men kontrollera batteriets hälsa på äldre bilar.");
        TEXT.put("Hyundai Ioniq 5", "Tyst och mycket bekväm, och laddar snabbt på långresan. Kontrollera att återkallelserna för laddelektroniken är åtgärdade.");
        TEXT.put("Hyundai Ioniq Electric", "Lugn och mycket snål, mer förnuft än körglädje. Räckvidden är kort, så kontrollera batteriets hälsa och om bilen har 28 eller 38 kWh.");
        TEXT.put("Renault Megane E-Tech", "Smidig och lättkörd i ett behändigt format. Kontrollera vilket batteri bilen har, 40 eller 60 kWh, och att mjukvaran är uppdaterad.");
        TEXT.put("Hyundai Ioniq 9", "Stor, tyst och bekväm, byggd för långresor med många ombord. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Hyundai Kona Electric", "Kvick och lättkörd med låg förbrukning, men fjädringen är lite fast. Kontrollera att batteriåterkallelsen är åtgärdad på tidiga bilar.");
        TEXT.put("Kia EV6", "Sportigare än de flesta i klassen, med bra väghållning och snabb laddning. Kontrollera att återkallelserna för laddelektroniken är åtgärdade.");
        TEXT.put("Kia Niro EV", "Lättkörd, snål och förutsägbar snarare än rolig. Gott rykte för driftsäkerhet och lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia EV3", "Tyst och mogen för storleken, med trygg väghållning. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Kia EV5", "Bekväm och lugn familjebil med fokus på utrymme före körglädje. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Kia EV9", "Lugn och bekväm trots storleken, med plats för hela familjen. Den är tung, så räkna med dyrare däck och bromsar.");
        TEXT.put("Tesla Model 3", "Direkt styrning och kvick, men fjädringen är fast i äldre bilar. Kontrollera länkarmar, bromsar och passform på karossen.");
        TEXT.put("Tesla Model Y", "Kvick och direkt med fast fjädring, som blev mjukare i senare årsmodeller. Kontrollera länkarmar, bromsar och passform på karossen.");
        TEXT.put("Tesla Model X", "Mycket snabb och stabil för storleken. Luftfjädring och falkdörrar kan bli dyra att laga, så provkör noga och kontrollera allt som rör sig.");
        TEXT.put("Polestar 2", "Stabil och förarinriktad med känsla av kvalitet, men fjädringen är fast. Kontrollera att mjukvaran är uppdaterad på tidiga bilar.");
        TEXT.put("Nissan Leaf", "Lugn och lättkörd stadsbil med beprövad teknik. Batteriet saknar vätskekylning, så kontrollera batterihälsan innan köp.");
        TEXT.put("Renault Zoe", "Smidig och enkel i stan. Kontrollera batterihälsan och om batteriet ingår i köpet, eftersom en del äldre bilar såldes med hyrt batteri.");
        TEXT.put("Nissan Ariya", "Tyst och komfortabel med mjuk gång, mer resebil än sportbil. Kontrollera att mjukvaran är uppdaterad.");
        TEXT.put("Peugeot e-2008", "Bekväm och tyst med ett litet ratthjul som man bör prova före köp. Kontrollera att mjukvaran är uppdaterad och att laddningen fungerar.");
        TEXT.put("Opel Mokka-e", "Kvick och lättparkerad, trivs bäst i stan. Kontrollera att mjukvaran är uppdaterad och att laddningen fungerar.");
        TEXT.put("BYD Atto 3", "Mjuk och bekväm med avslappnad körning. Märket är nytt i Sverige, så kontrollera var närmaste verkstad finns.");
        TEXT.put("Ford Mustang Mach-E", "Stabil och ganska sportig med fast fjädring. Kontrollera att återkallelserna är åtgärdade och mjukvaran uppdaterad.");
        TEXT.put("Audi Q4 e-tron", "Tyst, stabil och välbyggd med bekväm gång. Tekniken delas med ID.4, så kontrollera att mjukvaran är uppdaterad på tidiga bilar.");
        TEXT.put("Mercedes EQA", "Mjuk och tyst med fokus på komfort. Kontrollera servicehistoriken, eftersom reparationer kan bli dyra utanför garantin.");
        TEXT.put("Mercedes EQB", "Lugn och bekväm med ovanligt bra utrymme för storleken. Kontrollera servicehistoriken, eftersom reparationer kan bli dyra utanför garantin.");
        TEXT.put("Mercedes EQE SUV", "Mycket tyst och komfortabel på långresa. Den är avancerad, så en bil med garanti kvar är att föredra.");
        TEXT.put("Mercedes GLA 250e", "Bekväm och lättkörd, tyst när den går på el. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Mercedes GLC 300e", "Bekväm och tyst på långresa, mjukare än sina konkurrenter. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Mercedes C 300e", "Tyst och bekväm med förfinad gång. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Volvo XC40", "Stabil och bekväm med bra stolar och hög sittställning. Kontrollera att service och återkallelser är gjorda.");
        TEXT.put("Volvo XC40 Recharge", "Mycket kvick och stabil med bra stolar. Drar en del på motorväg, och tidiga bilar ska ha fått sina mjukvaruuppdateringar.");
        TEXT.put("Volvo C40 Recharge", "Kvick och stabil med bra stolar, men sikten bakåt är begränsad. Tidiga bilar ska ha fått sina mjukvaruuppdateringar.");
        TEXT.put("Volvo EC40", "Kvick och stabil med bra stolar, men sikten bakåt är begränsad. Kontrollera att mjukvaran är uppdaterad.");
        TEXT.put("Volvo EX40", "Kvick och stabil med bra stolar och hög sittställning. Kontrollera att mjukvaran är uppdaterad.");
        TEXT.put("Volvo EX30", "Mycket kvick och smidig i stan, men trång bak. Tidiga bilar hade krångel med mjukvaran, så kontrollera att den är uppdaterad.");
        TEXT.put("Volvo EX90", "Tyst och komfortabel med mycket utrymme. Tidiga bilar hade krångel med mjukvaran, så kontrollera att den är uppdaterad.");
        TEXT.put("Volvo V60", "Trygg och bekväm långfärdsbil med mycket bra stolar. Håller väl om den är servad enligt plan, så gå igenom servicehistoriken.");
        TEXT.put("Volvo V60 Recharge", "Kraftfull och bekväm med mycket bra stolar. Kontrollera att laddningen fungerar och att elräckvidden är som den ska.");
        TEXT.put("Volvo V90 Recharge", "Stor, tyst och mycket bekväm på långresa. Kontrollera att laddningen fungerar och att elräckvidden är som den ska.");
        TEXT.put("Volvo S60 Recharge", "Kraftfull och stabil sedan med mycket bra stolar. Kontrollera att laddningen fungerar och att elräckvidden är som den ska.");
        TEXT.put("Volvo XC60 Recharge", "Kraftfull, tyst och bekväm med mycket bra stolar. Kontrollera att laddningen fungerar och att elräckvidden är som den ska.");
        TEXT.put("Volvo XC90 Recharge", "Bekväm och rymlig resebil med kraft i reserv. Kontrollera att laddningen fungerar, och luftfjädringen om bilen har en sådan.");
        TEXT.put("Toyota bZ4X", "Lugn och trygg med mjuk gång. Kontrollera att återkallelsen för hjulbultarna är åtgärdad på tidiga bilar.");
        TEXT.put("Subaru Solterra", "Trygg och stabil med fyrhjulsdrift som passar vinterväg. Kontrollera att återkallelsen för hjulbultarna är åtgärdad på tidiga bilar.");
        TEXT.put("BMW iX1", "Välbalanserad och kvick med kvalitetskänsla. Kontrollera servicehistoriken, eftersom reparationer kan bli dyra utanför garantin.");
        TEXT.put("BMW iX3", "Tyst och stabil med följsam gång, en av de mer körglada i klassen. Kontrollera servicehistoriken, eftersom reparationer kan bli dyra utanför garantin.");
        TEXT.put("BMW iX", "Mycket tyst och komfortabel, och kvick för storleken. Den är avancerad, så en bil med garanti kvar är att föredra.");
        TEXT.put("BMW 330e", "Riktigt rolig att köra med bra balans, och tyst på el i vardagen. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("BMW X1 xDrive30e", "Kvick och stabil med fyrhjulsdrift. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("BMW X3 xDrive30e", "Välbalanserad och bekväm, en av de mer körglada i klassen. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("BMW X5 xDrive45e", "Tyst, kraftfull och mycket bekväm med lång elräckvidd. Reparationer kan bli dyra, så en bil med garanti kvar är att föredra.");
        TEXT.put("Renault Scenic", "Tyst och lättkörd familjebil med snabb styrning. Modellen är ganska ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Cupra Tavascan", "Sportigare och fastare än sina syskon från Volkswagen och Skoda. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Cupra Leon PHEV", "Sportig och följsam med fast fjädring. Kontrollera att laddningen fungerar och att mjukvaran är uppdaterad.");
        TEXT.put("Volkswagen Passat", "Bekväm och stabil långfärdsbil som är lätt att trivas i. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Volkswagen Passat GTE", "Tyst och bekväm, el i vardagen och bensin på långresan. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Volkswagen Golf", "Välbalanserad och tyst för storleken, lätt att trivas i. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Volkswagen Golf GTE", "Kvick och välbalanserad, tyst på el i vardagen. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Volkswagen T-Roc", "Stabil och lättkörd med hög sittställning. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Volkswagen Tiguan eHybrid", "Bekväm och trygg, tyst på el i vardagen. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Volkswagen Polo", "Mogen och stabil för en småbil, även på motorväg. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Skoda Octavia", "Bekväm och lättkörd med mycket plats för pengarna. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Škoda Octavia iV", "Bekväm och rymlig, tyst på el i vardagen. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Skoda Superb", "Mycket bekväm resebil med enormt baksäte. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Škoda Superb iV", "Mycket bekväm resebil med enormt baksäte, tyst på el i vardagen. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Skoda Karoq", "Lättkörd och bekväm med praktisk kupé. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Skoda Kamiq", "Smidig och lättkörd med hög sittställning. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Skoda Fabia", "Lättkörd och rymlig för en småbil, trygg även på landsväg. Enkel att äga om servicen är skött.");
        TEXT.put("Škoda Kodiaq iV", "Bekväm och rymlig familjebil, tyst på el i vardagen. Kontrollera laddningen och att DSG-lådan har fått sin service.");
        TEXT.put("Toyota Corolla", "Följsam och lättkörd med mycket låg förbrukning som hybrid. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Toyota Yaris", "Smidig och snål, byggd för stan. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Toyota Prius Plug-in", "Lugn och extremt snål, mer förnuft än körglädje. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Toyota RAV4 Plug-in", "Stark och trygg med lång elräckvidd. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Suzuki Across", "Samma bil som Toyota RAV4 Plug-in i grunden, stark och trygg. Tekniken har gott rykte för driftsäkerhet.");
        TEXT.put("Lexus NX 450h+", "Tyst, förfinad och bekväm. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Kia Ceed", "Trygg och lättkörd med bra balans mellan komfort och stadga. Lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia Ceed SW PHEV", "Bekväm och lättkörd kombi, tyst på el i vardagen. Lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia Niro PHEV", "Lättkörd och snål, mer praktisk än rolig. Lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia Sportage", "Bekväm och trygg med lättskött förarmiljö. Lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia Sportage PHEV", "Bekväm och stark, tyst på el i vardagen. Lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Kia Picanto", "Pigg och lättparkerad, trivs bäst i stan. Enkel teknik och lång nybilsgaranti som ofta gäller även nästa ägare.");
        TEXT.put("Hyundai Tucson", "Bekväm och tyst med trygg väghållning. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Hyundai Tucson PHEV", "Bekväm och stark, tyst på el i vardagen. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Hyundai Ioniq PHEV", "Lugn och mycket snål, mer förnuft än körglädje. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Hyundai i20", "Lättkörd och stadig för en småbil. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Ford Focus", "Rolig att köra med exakt styrning och bra väghållning. Kontrollera servicehistoriken noga, särskilt på bilar med liten bensinmotor.");
        TEXT.put("Ford Kuga PHEV", "Stadig och ganska rolig att köra för klassen. Kontrollera att batteriåterkallelsen är åtgärdad.");
        TEXT.put("Nissan Qashqai", "Bekväm och lättkörd med bra sikt. Provkör noga om bilen har steglös automatlåda och kontrollera servicehistoriken.");
        TEXT.put("Peugeot 208", "Bekväm och smidig med ett litet ratthjul som man bör prova före köp. Kontrollera att kamremmen är bytt enligt plan på bensinmotorn.");
        TEXT.put("Peugeot 3008", "Bekväm och tyst med ett litet ratthjul som man bör prova före köp. Kontrollera att kamremmen är bytt enligt plan på bensinmotorn.");
        TEXT.put("Peugeot 3008 Hybrid", "Bekväm och kraftfull, tyst på el i vardagen. Prova det lilla ratthjulet och kontrollera att laddningen fungerar.");
        TEXT.put("Peugeot 308 PHEV", "Smidig och bekväm, tyst på el i vardagen. Prova det lilla ratthjulet och kontrollera att laddningen fungerar.");
        TEXT.put("Citroën C5 Aircross", "Mycket mjuk och bekväm, byggd för avslappnad körning. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Opel Grandland", "Stabil och bekväm utan att sticka ut. Kontrollera att laddningen fungerar och att bilen är servad enligt plan.");
        TEXT.put("Renault Clio", "Följsam och trevlig att köra för en småbil. Kontrollera servicehistoriken innan köp.");
        TEXT.put("Audi A3 PHEV", "Välbyggd och kvick med stabil väghållning. Kontrollera laddningen och att automatlådan har fått sin service.");
        TEXT.put("Audi Q3 TFSI e", "Välbyggd och stabil, tyst på el i vardagen. Kontrollera laddningen och att automatlådan har fått sin service.");
        TEXT.put("Audi Q5 TFSI e", "Tyst, kraftfull och stabil på långresa. Kontrollera laddningen och att automatlådan har fått sin service.");
        TEXT.put("Jeep Renegade 4xe", "Robust känsla och bra framkomlighet, men stötig på asfalt. Kontrollera laddningen och att återkallelserna är åtgärdade.");
        TEXT.put("Jeep Compass 4xe", "Hög sittställning och bra framkomlighet, men inte särskilt förfinad. Kontrollera laddningen och att återkallelserna är åtgärdade.");
        TEXT.put("Mitsubishi Outlander", "Mjuk och bekväm med fyrhjulsdrift som passar vinterväg. Beprövad teknik, men kontrollera batterihälsan på äldre laddhybrider.");
        TEXT.put("Mazda CX-60 PHEV", "Kraftfull och förarinriktad med fin kupé, men fjädringen är stötig i tidiga bilar. Kontrollera att uppdateringar och återkallelser är gjorda.");
        TEXT.put("Citroën ë-C4", "Mjuk och bekväm, byggd för avslappnad körning. Kontrollera att mjukvaran är uppdaterad och att laddningen fungerar.");
        TEXT.put("Cupra Born", "Samma grund som Volkswagen ID.3 men fastare och mer förarinriktad. Kontrollera att mjukvaran är uppdaterad på tidiga bilar.");
        TEXT.put("MG Marvel R", "Tyst och bekväm med mycket utrustning, mer resebil än körglad. Kontrollera servicehistorik och att mjukvaran är uppdaterad.");
        TEXT.put("BMW i3", "Kvick och mycket smidig i stan, med en speciell kupé och smala däck. Kontrollera batterihälsan och vad däcken kostar.");
        TEXT.put("Fiat 500e", "Charmig och lättparkerad stadsbil, men trång bak. Kontrollera vilket batteri bilen har, det stora eller det lilla.");
        TEXT.put("Mini Cooper SE", "Rolig och direkt att köra med fast fjädring. Räckvidden är kort, så den passar bäst i stan och som andrabil.");
        TEXT.put("Peugeot e-208", "Smidig och tyst med ett litet ratthjul som man bör prova före köp. Kontrollera att laddningen fungerar.");
        TEXT.put("Opel Corsa-e", "Lättkörd och kvick i stan, med samma teknik som Peugeot e-208. Kontrollera att laddningen fungerar.");
        TEXT.put("Honda e:Ny1", "Lugn och tyst med mjuk gång. Laddar långsammare än många konkurrenter, så prova en snabbladdning om du kör långt.");
        TEXT.put("Volkswagen ID.5", "Samma tysta och stabila gång som ID.4, med lägre taklinje bak. Kontrollera att mjukvaran är uppdaterad.");
        TEXT.put("Renault 5", "Pigg och följsam med trevlig kupé, men trång bak. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Kia EV4", "Tyst och bekväm med lång räckvidd för storleken. Modellen är ny, så det finns ännu lite erfarenhet av hur den åldras.");
        TEXT.put("Volvo V90", "Stor, tyst och mycket bekväm långfärdsbil med bra stolar. Håller väl om den är servad enligt plan, så gå igenom servicehistoriken.");
        TEXT.put("Mazda 6", "Trevlig att köra med följsam styrning och fin kupé. Kontrollera rost i underredet och servicehistoriken.");
        TEXT.put("Peugeot 308", "Smidig och bekväm med ett litet ratthjul som man bör prova före köp. Kontrollera att kamremmen är bytt enligt plan på bensinmotorn.");
        TEXT.put("Opel Astra", "Stabil och lättkörd utan att sticka ut. Kontrollera servicehistoriken innan köp.");
        TEXT.put("Hyundai i30", "Lättkörd och förutsägbar med låg ägandekostnad. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Seat Leon", "Följsam och lite sportigare än en Golf i vardagen. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Audi A4", "Tyst, välbyggd och stabil på motorväg. Reparationer kan bli dyra, så gå igenom servicehistoriken.");
        TEXT.put("Mazda CX-5", "En av de mer körglada i klassen, med fin kupé. Gott rykte för driftsäkerhet, men kontrollera rost i underredet.");
        TEXT.put("Mazda CX-30", "Följsam och välbyggd, men ganska trång bak. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Toyota RAV4", "Trygg och bekväm med låg förbrukning som hybrid. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Toyota C-HR", "Stadig och trevlig att köra, men mörk och trång bak. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Volvo XC60", "Trygg och bekväm med mycket bra stolar. Håller väl om den är servad enligt plan, så gå igenom servicehistoriken.");
        TEXT.put("Volkswagen Tiguan", "Bekväm och stabil med mycket plats. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Skoda Kodiaq", "Lugn och mycket rymlig familjebil. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Seat Ateca", "Stabil och lite fastare än sina syskon från Skoda. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Ford Kuga", "Stadig och ganska rolig att köra för klassen. Kontrollera servicehistoriken noga, särskilt på bilar med liten bensinmotor.");
        TEXT.put("Ford Puma", "Rolig att köra med exakt styrning och praktiskt bagage. Kontrollera servicehistoriken noga.");
        TEXT.put("Renault Captur", "Mjuk och lättkörd med flyttbart baksäte. Kontrollera servicehistoriken innan köp.");
        TEXT.put("Dacia Duster", "Enkel och tålig med hög markfrigång, men bullrigare än konkurrenterna. Kontrollera rost i underredet.");
        TEXT.put("Suzuki Swift", "Lätt, pigg och rolig i svängarna. Gott rykte för driftsäkerhet, men bagaget är litet.");
        TEXT.put("Mazda 2", "Följsam och trevlig att köra för en småbil. Gott rykte för driftsäkerhet om servicen är skött.");
        TEXT.put("Honda Jazz", "Lättkörd med ovanligt mycket plats för storleken. Mycket gott rykte för driftsäkerhet.");
        TEXT.put("Seat Ibiza", "Stabil och vuxen för en småbil. Kontrollera att automatlådan har fått sin service om bilen har DSG.");
        TEXT.put("Citroën C3", "Mjuk och bekväm i stan. Kontrollera att kamremmen är bytt enligt plan på bensinmotorn.");
        TEXT.put("Opel Corsa", "Lättkörd och enkel att leva med. Kontrollera servicehistoriken innan köp.");
        TEXT.put("Ford Fiesta", "En av de roligaste småbilarna att köra. Kontrollera servicehistoriken noga, särskilt på bilar med liten bensinmotor.");
        TEXT.put("Dacia Sandero", "Enkel och rymlig för pengarna, men bullrigare än dyrare småbilar. Billig att äga om servicen är skött.");
    }

    /** Alla modeller som har ett omdöme, och därför kan fyllas på. */
    static java.util.Set<String> modeller() {
        return java.util.Collections.unmodifiableSet(TEXT.keySet());
    }

    /** Omdömet för modellen, eller null när den saknas. */
    static String forModell(String modell) {
        return TEXT.get(modell);
    }
}
