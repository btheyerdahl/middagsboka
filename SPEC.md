# Middagsboka – spesifikasjon

> Levende dokument. Oppdateres når vi endrer noe. Se «Endringslogg» nederst og «Tekniske beslutninger».

## Bakgrunn og formål
Vi er en familie på fire: to voksne og to barn på 2 og 5 år. Jeg planlegger middager og handler inn én gang i uka, vanligvis for en uke av gangen, men noen ganger kortere eller lengre. Appen skal:
- gjøre planleggingen rask og enkel
- bygge opp et kartotek over retter vi har spist, med vurderinger
- foreslå middager ut fra hva vi liker og hva vi ikke har hatt på en stund
- hjelpe oss gradvis mot et mer variert kosthold i tråd med Helsedirektoratets kostråd, uten å være streng eller moraliserende
- gi en kort, overordnet handleoversikt når planen er laget

Begge voksne skal kunne se og redigere alt. Kona mi vil oftest bare sjekke hva vi skal ha i dag.

## Teknisk oppsett
- Webapp (PWA) som legges til på Hjem-skjermen på iPhone via Safari og åpnes i fullskjerm (manifest, apple-touch-icon, standalone).
- Hosting: GitHub Pages fra et offentlig repo.
- Data og innlogging: Firebase (gratis Spark-plan). Firestore for data og Firebase Authentication med e-post/passord. Vi bruker én felles konto.
- Sikkerhetsregler i Firestore: bare innlogget bruker kan lese og skrive. Firebase-konfigurasjonen i koden er ikke hemmelig (forklart under «Tekniske beslutninger»).
- Endringer synkroniseres i sanntid mellom telefonene. Firestores offline-cache er slått på.
- Enkel løsning uten byggesteg: vanilla JS med ES-moduler og Firebase fra CDN. Koden skal være lett å forstå og videreutvikle.
- Alt grensesnitt er på norsk bokmål.

## Datamodell
**Ingredienser** (én felles liste som vokser etter hvert, endret i versjon 1.1):
- navn og én kategori
- Faste kategorier: 🐟 fet fisk, 🐠 mager fisk, 🥩 rødt kjøtt, 🍗 hvitt kjøtt, 🌭 bearbeidet kjøtt, 🌱 vegetarprotein, 🥦 grønnsaker, 🍄 sopp, 🫘 belgvekster, 🍎 frukt og bær, 🌾 fullkorn, 🍚 ris/pasta/brød, 🥔 poteter, 🧀 meieri og egg, 🥜 nøtter og frø, 🫙 saus/krydder/annet.
- Grønnsaker, sopp, belgvekster og frukt og bær teller som *grønt* (🥦). Fullkorn teller som *fullkorn* (🌾). Poteter regnes ikke som grønnsak.
- Egne kategorier kan legges til (navn, emoji, teller som grønt / fullkorn / ingen av delene), både fra skjemaet og fra siden «Ingredienser».
- Første gang en ny ingrediens skrives inn, spør appen om kategori (nedtrekksliste). Deretter huskes det.
- Kategorien kan endres når som helst: trykk på ingrediensen i rett-skjemaet («Endre kategori» for hovedingrediensen), eller på siden «Ingredienser». Endringen gjelder alle retter.
- Når man skriver, foreslås eksisterende ingredienser, slik at «kjøttdeig» alltid er samme ingrediens.

**Retter**:
- navn (f.eks. «Laks med ris og brokkolini»)
- hovedingrediens (én, valgfri) og andre ingredienser (så mange man vil)
- hva slags middag retten er, utledes: hovedingrediensens kategori hvis den er fisk eller kjøtt; ellers første andre ingrediens som er fisk eller kjøtt (pasta med bacon = bearbeidet kjøtt); ellers vegetar. Retter uten ingredienser telles ikke.
- passer til: hverdag | helg | begge
- skår voksne og skår barn: 👎 / 👌 / 😍 eller ikke skåret
- valgfri lenke og notat
- Historikk (datoer og «sist spist») utledes fra planen og lagres ikke dobbelt.

**Plan**: én oppføring per dato med type middag (med rett) | restedag | ute/annet.

**Perioder**: planleggingsperiode med valgfri start- og sluttdato.

**Unntaksperioder**: navn, start, slutt (f.eks. jul, påske, sommerferie).

## Skjermbilder
Navigasjon nederst med fire faner: **I dag**, **Plan**, **Kartotek** og **Utvikling**. Innstillinger ligger bak et lite ikon.

**I dag** (startsiden)
- Dagens middag stort og tydelig (med notat og knapp til oppskriften hvis retten har det), deretter resten av perioden. Er vi mellom to perioder, vises neste periode.
- Et lite, valgfritt kort for å skåre gårsdagens middag: «Hvordan var taco i går?» med store emoji-knapper for voksne og barn. Knappene skal være så store og enkle at en femåring kan trykke selv. Kortet forsvinner når det er skåret eller lukket.
  - Skåren lagres på retten med én gang (overskriver forrige skår). Eksisterende skår vises som valgt.
  - Når både voksne og barn har trykket, vises «Takk! 😊» et øyeblikk før kortet forsvinner.
  - At kortet er ferdig lagres på dagen i planen (`skaarkort: 'ferdig'`), så det forsvinner på begge telefonene.

**Plan**
- Opprett en ny periode og velg start- og sluttdato.
- Dager vises i en liste. Mandag–torsdag er hverdag, og fredag–søndag er helg. Det skal være tydelig visuelt.
- Norske helligdager og offentlige høytidsdager vises med navn i kalenderen (f.eks. «17. mai», «2. påskedag») og regnes som helg. Kjente aftener (julaften, nyttårsaften, påskeaften, pinseaften) vises med navn, men beholder vanlig dagtype.
- På hver dag kan man velge en rett fra kartoteket (med søk), sette restedag eller ute/annet, eller **opprette en ny rett direkte**: skriv navnet, fyll ut de tre feltene, og retten lagres samtidig i kartoteket.
- Knappen **«Foreslå»** fyller bare tomme dager. Vekting velges med en enkel bryter: balansert (standard) | voksne | barn.
- Hver dag har en knapp for nytt forslag, slik at man kan bytte ut én dag.
- Man kan flytte retter mellom dager: trykk på dagen → «Flytt til annen dag». Har måldagen noe fra før, bytter de plass.
- Én periode vises om gangen, med piler for forrige/neste. Ny periode foreslås fra dagen etter forrige periode (eller i dag), og en uke fram. En periode kan være høyst 28 dager. Sletter man en periode, slettes middagene i den også.
- I valget av rett vises først retter som passer dagtypen, så de andre. Retter som allerede er brukt i perioden er merket.
- Diskret kostholdsstatus under planen.
- Knappen **«Handleoversikt»** viser alle ingrediensene for perioden gruppert etter kategori, sammenslått med antall («Laks ×2»), og har en kopier-knapp. Huskeliste, ikke komplett handleliste.
  - Teller alle middager i perioden (ikke restedager og ute/annet). Sortert etter antall, så alfabetisk.
  - Retter uten ingredienser vises under «Andre retter».
  - Knappene «Kopier» og «Del …» (iPhonens delingsmeny, f.eks. til Notater eller Meldinger).
  - «Handleoversikt» er hovedknappen nederst på Plan. «+ Ny periode» ligger under dagene.

**Kartotek**
- Liste over alle retter med søk og enkle filtre (hva slags middag, hverdag/helg).
- For hver rett vises skårer, «sist spist» og antall ganger spist.
- Man kan redigere retter og skår når som helst.
- Egen side **Ingredienser** (fra knapp nederst i Kartotek): ingrediensene gruppert etter kategori, med søk. Rette navn og kategori; endringer gjelder alle retter. Ingredienser som ingen retter bruker kan slettes. Egne kategorier kan lages, endres og slettes (når ingen ingredienser bruker dem).
- En rett som står i planen kan ikke slettes (historikken ville da forsvunnet).

**Utvikling**
- Enkle grafer per uke over tid: fiskemiddager (med fet fisk markert), vegetar, rødt kjøtt og bearbeidet kjøtt.
- Kostrådene vises som en tynn referanselinje eller et bånd.
- Unntaksperioder vises nedtonet eller utelates.

**Innstillinger**
- Unntaksperioder
- Eksport av alle data til JSON-fil (sikkerhetskopi)
- Logg ut

## Forslagslogikk
For hver tom dag velges en rett fra kartoteket som passer dagtypen (hverdag → hverdag og begge, helg → helg og begge). Rettene får poeng ut fra:
1. **Preferanse** etter valgt vekting. Ikke skåret regnes som 👌. 👎 trekker kraftig ned, men utelukker ikke retten.
2. **Tid siden sist** spist. Jo lenger siden, desto høyere poeng. Retter som aldri er spist får middels poeng.
3. **Kostholdsmål** for perioden. Fisk og vegetar plasseres helst på hverdager. I helgene veier preferanse tyngre, og kosthold teller mindre.
4. **Variasjon**: ingen rett to ganger i samme periode, ikke samme ingrediens to dager på rad (saus/krydder/annet regnes ikke), og ikke samme slags middag mange dager på rad.
5. **Litt tilfeldighet**, slik at forslagene ikke blir like hver gang.

Logikken holdes enkel, med alle vekter samlet på ett sted (`VEKTER` øverst i `js/forslag.js`).

Detaljer:
- «Foreslå» fyller bare tomme dager **fra i dag og framover**. Hver dag har en 🔄-knapp for nytt forslag (ikke på restedager og ute/annet). Nytt forslag velger aldri den retten som står der fra før.
- Vektingsbryteren heter «Alle | Voksne | Barn» (= balansert | voksne | barn) og huskes på telefonen.
- Skår gir poeng: 😍 3, 👌 1, 👎 −5. Vekting balansert 50/50, voksne/barn 80/20. I helgene ganges preferansen med 1,5.
- Tid siden sist: ett poeng per 14 dager, maks 3. Aldri spist: 1,5.
- Variasjon: samme rett i perioden −20 (brukes bare hvis det ikke finnes andre), felles ingrediens med dagen før/etter −6, samme slags middag dagen før −1, to dager før −5.
- Tilfeldighet: 0–1,5 poeng.
- Kostholdsmål: +2,5 på hverdag / +0,75 i helg for kategorier vi trenger mer av, tilsvarende minus for det vi har nok av.

## Kosthold: tonen er viktigst
Appen skal hjelpe, ikke kjefte. Ingen røde varsler, ingen advarsler og ingen moralisering.

**Referanse (Helsedirektoratet):** fisk 2–3 middager i uka, minst én med fet fisk. Vegetar 1–2 i uka. Rødt kjøtt høyst omtrent 2 middager i uka. Bearbeidet kjøtt så lite som mulig. Grønnsaker og fullkorn telles også.

**Egne mål:** Appen beregner vårt eget snitt per uke over de siste 8 ukene. Unntaksperioder, restedager og ute/annet telles ikke med. Ukens mål er ett steg bedre enn vårt snitt, i retning kostrådene. Eksempel: snitt 1,2 fisk → mål 2; snitt 3,5 rødt kjøtt → mål 3. Perioder av ulik lengde normaliseres til per uke.

**Oppstart:** De første 4 ukene med data viser appen bare status og bruker ikke kostholdsmål i forslagene.

**Status under planen:** én rolig linje, for eksempel «🐟 2 (1 fet) · 🌱 1 · 🥩 3 · 🥦 4». Når vi gjør det bedre enn snittet, kan appen gi kort ros, for eksempel «Mer fisk enn vanlig denne uka 👍». Når vi gjør det dårligere, sier den ingenting.

**Unntaksperioder:** ingen status og ingen dytt, og de påvirker ikke snittet. Rettene og skårene registreres likevel.

**Slik er det bygget (`js/kosthold.js`):**
- Statuslinjen: «🐟 2 (1 fet) · 🌱 1 · 🥩 3 · 🥦 4 · 🌾 2». 🥦 = middager med minst én ingrediens som teller som grønt, 🌾 = middager med minst én fullkornsingrediens. Bearbeidet kjøtt vises ikke i linjen (bare i infoarket og grafene).
- Trykk på linjen åpner «Om kosthold»: tall for perioden, eget snitt, «Et lite steg videre» (ukens mål) og Helsedirektoratets råd. Nøytral tone.
- Ros vises når perioden (omregnet per uke) er minst 0,75 bedre enn snittet. Bare én ros om gangen, i rekkefølgen fisk, vegetar, rødt kjøtt, fet fisk, bearbeidet. «denne uka» for 7-dagersperioder, ellers «i denne perioden».
- Oppstart = færre enn 28 dager med data (dager med noe i planen, utenom unntak). Da vises status, men ingen ros, og forslagene bruker ikke mål.
- Mål for «mer»-grupper: snitt rundet ned + 1, men ikke over øvre råd (fisk 3, fet fisk 1, vegetar 2). Mål for «mindre»-grupper over rådet: snitt rundet opp − 1, men ikke under rådet (rødt 2, bearbeidet 0). Allerede innenfor: hold nivået (snitt avrundet).
- Ukemål regnes om til periodens lengde (dager utenom unntak) og brukes i forslagene.

## Design
- Lyst, rolig og litt koselig: varm offwhite bakgrunn, dempede jordfarger (f.eks. salvie, terrakotta) og myke hjørner.
- God lesbarhet: grunntekst minst 18 px, god kontrast (minst WCAG AA), store trykkflater (minst 48 px) og ingen grå tekst som er vanskelig å lese.
- Teksten følger iPhonens innstilling for tekststørrelse der det er mulig (`font: -apple-system-body` og rem-enheter).
- Skal fungere godt med én hånd. De viktigste knappene er nederst.
- Ingen mørk modus i første versjon, med mindre det er nesten gratis.

## Utenfor første versjon
Mengder og gram, fullstendige oppskrifter, kobling til andre apper, varsler, automatisk læring av hverdag/helg og sesongretter.

## Byggerekkefølge
1. Oppsett av Firebase, innlogging og publisering på GitHub Pages, med en tom app som kan legges på Hjem-skjermen
2. Kartotek og verdier
3. Plan og «I dag», inkludert ny rett direkte fra planen
4. Skåring
5. Handleoversikt
6. Forslag
7. Kostholdsstatus
8. Utvikling
9. Unntaksperioder og eksport

Etter hvert steg: hva som skal testes, og hvordan endringene publiseres.

## Tekniske beslutninger
*(Godkjent 2026-12-15.)*

- **Firestore-struktur:** seks samlinger på toppnivå: `verdier` (ingrediensene; navnet er beholdt fra før), `kategorier` (egne ingredienskategorier), `retter`, `plan` (dokument-ID = dato, `2026-12-15`), `perioder`, `unntak`. Retter peker på ingredienser med ID, slik at en ingrediens kan få nytt navn uten at rettene må endres.
- **Sikkerhetsregler:** bare familiens kontoer (sjekkes med bruker-ID, i dag to) kan lese og skrive. Ny konto = legg til bruker-ID-en i `firestore.rules` og lim reglene inn i Firebase. Det er strengere enn «alle innloggede», fordi hvem som helst ellers kunne opprettet en egen konto og fått tilgang.
- **Hvorfor Firebase-konfigurasjonen ikke er hemmelig:** den sier bare *hvilket* prosjekt appen snakker med, omtrent som en adresse. Det er sikkerhetsreglene og passordet som bestemmer hvem som slipper inn.
- **Uke:** mandag–søndag. **Snitt** = antall middager i kategorien ÷ antall planlagte dager (utenom unntaksperioder) × 7. Restedager og ute/annet gir ingen kategori.
- **«Ett steg bedre»:** for det vi vil ha mer av (fisk, fet fisk, vegetar): snittet rundet opp til neste hele tall, men ikke over øvre referanse. For det vi vil ha mindre av (rødt, bearbeidet): rundet ned, men ikke under referansen. Er vi allerede innenfor kostrådene, er målet å holde nivået.
- **Helligdager:** regnes ut i appen (`js/dato.js`), uten ekstern tjeneste. Faste: 1. jan, 1. mai, 17. mai, 25. og 26. des. Bevegelige, ut fra påskedag: palmesøndag, skjærtorsdag, langfredag, 1. og 2. påskedag, Kristi himmelfartsdag, 1. og 2. pinsedag.
- **Perioder** kan ikke overlappe.
- **Statuslinjen:** 🥦 = antall middager med grønt, 🌾 = antall middager med fullkorn (se Ingredienser).
- **Publisering:** endringer legges rett i hovedgrenen («main») i repoet `middagsboka`. GitHub Pages publiserer automatisk.
- **Felter i databasen:** `verdier/{id}`: navn, kategori (id fra `FASTE_KATEGORIER` i `js/modell.js`, eller id i `kategorier`). `kategorier/{id}`: navn, emoji, teller (`gront`|`fullkorn`|null), nr (rekkefølge). `retter/{id}`: navn, hovedingrediensId, ingrediensIder (liste), passer (`hverdag`|`helg`|`begge`), skarVoksne og skarBarn (`nei`|`ok`|`elsker`|null), lenke, notat.
- **Flytting fra 1.0:** appen gjør om gamle data automatisk. Gammel hoveddel beholder kategorien (vegetar → vegetarprotein), grønt → grønnsaker, fullkornstilbehør → fullkorn, annet tilbehør → ris/pasta/brød (poteter hvis navnet inneholder «potet»). Samme navn i flere felt blir én ingrediens.
- **Nye ingredienser** lagres sammen med retten (i samme operasjon), så det blir ikke liggende igjen verdier fra skjema som ble avbrutt. Navn sammenlignes uten store/små bokstaver; første bokstav gjøres stor.
- **Unntaksperioder:** `unntak/{id}`: navn, start, slutt. Kan ikke overlappe hverandre, ingen makslengde. Hurtigvalg for navn; «Jul» foreslår 24.12–1.1 og «Påske» palmesøndag–2. påskedag. Dagene får et grått merke med navnet i planen. Sletting fjerner bare unntaket, ikke middagene.
- **Sikkerhetskopi:** én JSON-fil (`middagsboka-ÅÅÅÅ-MM-DD.json`) med alle samlinger. På iPhone åpnes delingsmenyen («Arkiver i Filer»), ellers lastes filen ned. Det finnes ingen import i v1; filen er en kopi for sikkerhets skyld.
- **Perioder:** `perioder/{id}`: start, slutt. **Plan:** `plan/{dato}`: type (`middag`|`rest`|`ute`), rettId.
- **Grafer:** tegnes som enkel SVG, uten diagrambibliotek. Én stolpe per uke (ISO-uke, mandag–søndag), valgbart tidsrom 3 mnd / 6 mnd / 1 år (huskes på telefonen). Fisk vises som stablet stolpe (fet mørk blå, mager lys blå). En uke regnes som unntak når minst 4 av dagene er i en unntaksperiode; den vises som grått felt uten stolpe. Trykk på en uke viser tallene. «Vis som tabell» viser de samme tallene i tekst.
- **Versjonsnummer:** alle lokale filer lastes med «?v=<versjon>», så telefonen ikke kan blande gamle og nye filer. Før hver publisering kjøres `node verktoy/sett-versjon.mjs <ny versjon>`. Versjonen vises nederst i Innstillinger.
- **Service worker:** ikke i første versjon (unngår problemer med at telefonen viser en gammel versjon). Kan legges til senere for å åpne appen helt uten nett.

## Endringslogg
- 2026-12-15: Første versjon av spesifikasjonen.
- 2026-12-15: Steg 9 ferdig (unntaksperioder og sikkerhetskopi). Første versjon er komplett.
- 2026-12-15: Versjon 1.1: hovedingrediens + så mange ingredienser man vil, felles ingredienskategorier (også egne), handleoversikt etter kategori.
- 2026-12-15: Versjon 1.2: kategori velges i nedtrekksliste, og kan endres direkte fra rett-skjemaet.
- 2026-12-15: Sikkerhetsreglene slipper inn to kontoer (felles konto og kona sin).
- 2026-12-15: Versjon 1.3: Innstillinger viser kontoens bruker-ID, så den kan sammenlignes med sikkerhetsreglene.
- 2026-12-16: Versjon 1.4: «Flytt til en annen dag» er en tydelig knapp øverst når man trykker på en planlagt dag.
- 2026-12-15: Versjon 1.0: versjonsnummer på filene og i Innstillinger.
- 2026-12-15: Steg 8 ferdig (utvikling).
- 2026-12-15: Steg 7 ferdig (kostholdsstatus og mål i forslag).
- 2026-12-15: Steg 6 ferdig (forslag).
- 2026-12-15: Steg 5 ferdig (handleoversikt).
- 2026-12-15: Steg 4 ferdig (skåring).
- 2026-12-15: Steg 3 ferdig (plan og «I dag»).
- 2026-12-15: Steg 1 og 2 ferdig (oppsett, kartotek og verdier).
- 2026-12-15: Plan godkjent. Lagt til norske helligdager, ikke-overlappende perioder og 🌾 i statuslinjen.
