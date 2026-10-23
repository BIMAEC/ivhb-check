# Parzellen pro Bauzone (harmonisierte Gemeinden)

Je Bauzone (Gemeinde × kommunale Zone) **eine** Parzelle in den 63 Gemeinden mit harmonisierter BZO in Kraft. Bauzonen = kantonale Kategorien W1–W5+, WG2–WG5+, K, Z, Q, IG, IG-HD, IG-eHD und OE (Zonen für öffentliche Bauten); nicht enthalten: Weiler, Landwirtschafts-, Freihalte-, Erholungs-, Reserve-, nicht zugewiesene Zonen, Wald, Gewässer, Strassen, Bahnareal.

## Kennzahlen

| | Anzahl |
|---|---|
| Bauzonen (Gemeinde × Zone) | 654 |
| Parzelle gefunden | 654 (100 %) |
| **unbebaut** (kein Gebäude in der AV-Bodenbedeckung, keine Adresse auf der Parzelle) | 364 (56 %) |
| bebaut (in dieser Zone fand sich in der Stichprobe keine unbebaute Parzelle) | 290 (44 %) |
| Adresse **auf der Parzelle** | 288 (44 %) |
| Adresse der **Nachbarparzelle** (bei unbebauter Parzelle; Median 20 m) | 366 (56 %) |
| Parzelle vollständig in der Zone | 571 (87 %) |
| Parzelle ≥ 90 % in der Zone | 594 (91 %) |

| Kategorie | Zonen | davon unbebaut | mit eigener Adresse |
|---|---|---|---|
| W1 | 42 | 32 | 10 |
| W2 | 127 | 93 | 34 |
| W3 | 56 | 33 | 23 |
| W4 | 8 | 4 | 4 |
| W5+ | 1 | 1 | 0 |
| WG2 | 38 | 17 | 21 |
| WG3 | 40 | 25 | 15 |
| WG4 | 7 | 5 | 2 |
| WG5+ | 4 | 1 | 3 |
| K | 114 | 67 | 47 |
| Z | 32 | 16 | 16 |
| Q | 15 | 6 | 9 |
| IG | 11 | 3 | 8 |
| IG-HD | 75 | 37 | 37 |
| IG-eHD | 21 | 13 | 7 |
| OE | 63 | 11 | 52 |

## Hinweise zur Verwendung

- **Adresse und unbebaut:** Eine unbebaute Parzelle hat im Adressverzeichnis keine eigene Adresse. Dort steht die nächste Adresse (Spalte `adresse_distanz_m`, `adresse_parzellennummer`). Für die Soll-Abfrage reicht das, weil die Regeln an der Zone hängen, die Fläche aber der Nachbarparzelle entspräche. Für einen Fläche-genauen Test sind die bebauten Zeilen (`adresse_auf_parzelle = ja`) geeigneter.
- **«Unbebaut»** ist eine Näherung (AV-Bodenbedeckung «Gebäude» und GWR-Adresse); Neubauten nach dem letzten AV-Nachführungsstand fehlen.
- **Stichprobe:** Je Zone wurden 60 Zufallspunkte im Zonenpolygon abgefragt, die Parzelle ist also nicht die einzige oder «beste» der Zone, sondern ein typischer Vertreter (mittlere Fläche, möglichst ganz in der Zone).
- Vollständig mit EGRID, Koordinaten (LV95) und BZO-Dokument: `Parzellen-pro-Bauzone.csv`.

## Alle Zonen

| Gemeinde | Zone | Kat. | EGRID | Nr. | Fläche m² | unbebaut | Adresse | Adresse von |
|---|---|---|---|---|---|---|---|---|
| Aesch (ZH) | W1A | W1 | CH446900777983 | 1457 | 809 | ja | Feldstrasse 66, 8904 Aesch ZH | Nachbar (26 m) |
| Aesch (ZH) | W1B | W1 | CH107769750048 | 1682 | 1380 | nein | Grossacherstrasse 23.1, 8904 Aesch ZH | Parzelle |
| Aesch (ZH) | W2 | W2 | CH476977700023 | 1267 | 934 | ja | Brunnenzelgstrasse 1, 8904 Aesch ZH | Nachbar (19 m) |
| Aesch (ZH) | W2 1/2A | W2 | CH230077697968 | 1203 | 405 | nein | Eichacherstrasse 32, 8904 Aesch ZH | Parzelle |
| Aesch (ZH) | W2 1/2B | W2 | CH646900777519 | 1553 | 510 | nein | Hornstrasse 10, 8904 Aesch ZH | Parzelle |
| Aesch (ZH) | W3 | W3 | CH890077756949 | 1597 | 3801 | nein | Dorfstrasse 19b, 8904 Aesch ZH | Parzelle |
| Aesch (ZH) | K | K | CH676977750037 | 1557 | 287 | ja | Hornstrasse 1a, 8904 Aesch ZH | Nachbar (23 m) |
| Aesch (ZH) | G | IG-HD | CH630077697830 | 1391 | 319 | ja | Eichacherstrasse 15a, 8904 Aesch ZH | Nachbar (16 m) |
| Aesch (ZH) | Oe | OE | CH607769780063 | 59 | 2286 | nein | Islisbergstrasse 11, 8904 Aesch ZH | Parzelle |
| Aeugst am Albis | WA | W2 | CH107701892016 | 310 | 752 | ja | Stümelweg 5, 8914 Aeugst am Albis | Nachbar (20 m) |
| Aeugst am Albis | WB | W2 | CH832077018210 | 2115 | 275 | ja | Büelstrasse 9, 8914 Aeugst am Albis | Nachbar (86 m) |
| Aeugst am Albis | K2A | K | CH670177812089 | 2028 | 711 | ja | Chalofenweg 12.1, 8914 Aeugstertal | Nachbar (21 m) |
| Aeugst am Albis | K2B | K | CH370177872076 | 1193 | 794 | nein | Breitenstrasse 5, 8914 Aeugst am Albis | Parzelle |
| Aeugst am Albis | OeBa | OE | CH688920017774 | 1535 | 10485 | nein | Riedstrasse 14, 8914 Aeugstertal | Parzelle |
| Affoltern am Albis | W2 | W2 | CH648928770771 | 6462 | 901 | ja | Wilgibelweg 18, 8910 Affoltern am Albis | Nachbar (5 m) |
| Affoltern am Albis | W3a | W3 | CH167728898003 | 3883 | 771 | ja | Erlenweg 25, 8910 Affoltern am Albis | Nachbar (15 m) |
| Affoltern am Albis | W3b | W3 | CH578977952825 | 6408 | 838 | ja | Ferenbacherstrasse 27, 8909 Zwillikon | Nachbar (18 m) |
| Affoltern am Albis | W4 | W4 | CH527784288955 | 4663 | 3119 | ja | In der Halden 1, 8909 Zwillikon | Nachbar (43 m) |
| Affoltern am Albis | W5 | W5+ | CH832877897225 | 1930 | 981 | ja | Gartenstrasse 9, 8910 Affoltern am Albis | Nachbar (42 m) |
| Affoltern am Albis | WG3 | WG3 | CH607789842831 | 4681 | 961 | ja | Am Hofibach 30, 8909 Zwillikon | Nachbar (11 m) |
| Affoltern am Albis | WG4 | WG4 | CH227770288989 | 1418 | 1171 | ja | Grossmatt 2, 8910 Affoltern am Albis | Nachbar (20 m) |
| Affoltern am Albis | WG5 | WG5+ | CH959328778986 | 6901 | 2396 | nein | Zeughausstrasse 8, 8910 Affoltern am Albis | Parzelle |
| Affoltern am Albis | K | K | CH727794288991 | 5992 | 384 | ja | Alte Dorfstrasse 1b, 8910 Affoltern am Albis | Nachbar (8 m) |
| Affoltern am Albis | Z4 | Z | CH292877708974 | 1393 | 619 | ja | Betpurhöhe 3, 8910 Affoltern am Albis | Nachbar (13 m) |
| Affoltern am Albis | Z5 | Z | CH492877078901 | 6632 | 4389 | ja | Obere Bahnhofstrasse 15.1, 8910 Affoltern am Albis | Nachbar (12 m) |
| Affoltern am Albis | G | IG-HD | CH632877899768 | 5169 | 2160 | ja | Sagistrasse 12, 8910 Affoltern am Albis | Nachbar (44 m) |
| Affoltern am Albis | I | IG-HD | CH292877938905 | 5902 | 1986 | ja | Lindenmoosstrasse 15.1, 8910 Affoltern am Albis | Nachbar (52 m) |
| Affoltern am Albis | Oe | OE | CH567728899447 | 6095 | 2800 | nein | Butzenstrasse 11, 8910 Affoltern am Albis | Parzelle |
| Bäretswil | W2/25 | W2 | CH648961778287 | 7772 | 468 | ja | Tödistrasse 31, 8344 Bäretswil | Nachbar (16 m) |
| Bäretswil | W2/35 | W2 | CH136177898736 | 7650 | 400 | ja | Hüttenstrasse 8, 8344 Bäretswil | Nachbar (15 m) |
| Bäretswil | W2/45 | W2 | CH207789716176 | 8365 | 855 | ja | Brunaustrasse 6, 8345 Adetswil | Nachbar (14 m) |
| Bäretswil | W3/55 | W3 | CH718914617793 | 8200 | 1319 | nein | Bettswilerstrasse 24, 8344 Bäretswil | Parzelle |
| Bäretswil | WG2/45 | WG2 | CH578977876116 | 7712 | 473 | nein | Mühlestrasse 63, 8344 Bäretswil | Parzelle |
| Bäretswil | WG3/50 | WG3 | CH736177898429 | 7928 | 414 | ja | In der Mettlen 2.1, 8344 Bäretswil | Nachbar (21 m) |
| Bäretswil | K1 | K | CH757261778936 | 6884 | 382 | ja | Rosinlistrasse 1, 8345 Adetswil | Nachbar (9 m) |
| Bäretswil | K2 | K | CH296177838917 | 7872 | 692 | nein | Adetswilerstrasse 14a, 8344 Bäretswil | Parzelle |
| Bäretswil | K3 | K | CH136177897746 | 7063 | 804 | nein | Bahnhofstrasse 9, 8344 Bäretswil | Parzelle |
| Bäretswil | I | IG | CH548961778719 | 602 | 2450 | ja | Wetzikerstrasse 70.7, 8344 Bäretswil | Nachbar (42 m) |
| Bäretswil | GI | IG-HD | CH448961771528 | 8345 | 17363 | nein | Tobelstrasse 11, 8345 Adetswil | Parzelle |
| Bäretswil | GII | IG-HD | CH396177878968 | 8602 | 1067 | ja | Schürlistrasse 8, 8344 Bäretswil | Nachbar (35 m) |
| Bäretswil | Oe | OE | CH927780618950 | 5062 | 3433 | nein | Rainstrasse 1, 8344 Bäretswil | Parzelle |
| Bassersdorf | W1 1.1 | W1 | CH767791860889 | 3799 | 1004 | ja | Alte Bergstrasse 4a, 8303 Bassersdorf | Nachbar (6 m) |
| Bassersdorf | W2D 1.9 | W2 | CH588691867771 | 3546 | 776 | ja | Im Bächli 111, 8303 Bassersdorf | Nachbar (14 m) |
| Bassersdorf | W2L 1.5 | W2 | CH988991867748 | 1414 | 851 | ja | Schatzackerstrasse 92, 8303 Bassersdorf | Nachbar (13 m) |
| Bassersdorf | W3 2.5 | W3 | CH778677919184 | 328 | 429 | ja | Püntweg 10, 8303 Bassersdorf | Nachbar (12 m) |
| Bassersdorf | WG2 1.9 | WG2 | CH389391867747 | 3327 | 1934 | nein | Neue Winterthurerstrasse 22, 8303 Bassersdorf | Parzelle |
| Bassersdorf | WG3 2.5 | WG3 | CH467791869012 | 409 | 701 | nein | Klotenerstrasse 70, 8303 Bassersdorf | Parzelle |
| Bassersdorf | WG5/5.0 | WG5+ | CH550991778683 | 5841 | 2256 | ja | Hardstrasse 20, 8303 Bassersdorf | Nachbar (43 m) |
| Bassersdorf | K | K | CH318675917759 | 3937 | 1207 | nein | Birchwilerstrasse 1, 8303 Bassersdorf | Parzelle |
| Bassersdorf | G | IG-HD | CH888791867739 | 3035 | 3168 | ja | Grindelstrasse 26, 8303 Bassersdorf | Nachbar (19 m) |
| Bassersdorf | J | IG-HD | CH948691778782 | 3018 | 4766 | ja | Grindelstrasse 12, 8303 Bassersdorf | Nachbar (116 m) |
| Bassersdorf | ÖB | OE | CH859091778625 | 581 | 2454 | nein | Steinligstrasse 5, 8303 Bassersdorf | Parzelle |
| Brütten | W1/20 | W1 | CH243318777889 | 1355 | 676 | nein | Säntisstrasse 33e, 8311 Brütten | Parzelle |
| Brütten | W2/30 | W2 | CH407733781849 | 266 | 1089 | ja | Säntisstrasse 56, 8311 Brütten | Nachbar (21 m) |
| Brütten | W2/40 | W2 | CH743318777519 | 1112 | 1005 | ja | Harossenstrasse 32e, 8311 Brütten | Nachbar (18 m) |
| Brütten | W3/60 | W3 | CH627772183321 | 804 | 1188 | nein | Brühlstrasse 42, 8311 Brütten | Parzelle |
| Brütten | K1 | K | CH973377781807 | 168 | 812 | ja | Dorfstrasse 32, 8311 Brütten | Nachbar (16 m) |
| Brütten | K2 | K | CH988718337745 | 1310 | 1186 | ja | Zelglistrasse 7, 8311 Brütten | Nachbar (17 m) |
| Brütten | G | IG-eHD | CH473377771883 | 1518 | 2450 | nein | Gernstrasse 15, 8311 Brütten | Parzelle |
| Brütten | öB | OE | CH827778183393 | 160 | 2562 | nein | Chapfstrasse 12, 8311 Brütten | Parzelle |
| Buch am Irchel | W2/40 | W2 | CH467718257492 | 1771 | 3496 | ja | Hauptstrasse 55.1, 8414 Buch am Irchel | Nachbar (18 m) |
| Buch am Irchel | KI | K | CH212574187728 | 559 | 733 | ja | Desibachstrasse 5.1, 8414 Buch am Irchel | Nachbar (21 m) |
| Buch am Irchel | KII/40 | K | CH591877792585 | 834 | 478 | ja | Zimikerweg 1, 8414 Buch am Irchel | Nachbar (14 m) |
| Buch am Irchel | öB | OE | CH607725701877 | 1754 | 14681 | nein | Hauptstrasse 25b, 8414 Buch am Irchel | Parzelle |
| Buchs (ZH) | W2A | W2 | CH241099778967 | 2203 | 1108 | ja | Schulgasse 5.1, 8107 Buchs ZH | Nachbar (23 m) |
| Buchs (ZH) | W2B | W2 | CH799977801073 | 2193 | 763 | ja | Weinbergstrasse 15, 8107 Buchs ZH | Nachbar (22 m) |
| Buchs (ZH) | W3 | W3 | CH239977107895 | 2947 | 1871 | ja | Baumackerstrasse 11, 8107 Buchs ZH | Nachbar (24 m) |
| Buchs (ZH) | WG3 | WG3 | CH771077879906 | 2575 | 374 | nein | Ringstrasse 141, 8107 Buchs ZH | Parzelle |
| Buchs (ZH) | WGA | WG3 | CH307710769921 | 2517 | 1699 | ja | Mülibachstrasse 41a, 8107 Buchs ZH | Nachbar (81 m) |
| Buchs (ZH) | WGB | WG3 | CH307710879985 | 2647 | 3510 | ja | Wüeristrasse 1, 8107 Buchs ZH | Nachbar (44 m) |
| Buchs (ZH) | K | K | CH211087997773 | 2981 | 809 | ja | Haldenstrasse 1, 8107 Buchs ZH | Nachbar (7 m) |
| Buchs (ZH) | Z | Z | CH767799107086 | 1317 | 2147 | nein | Bahnhofstrasse 11, 8107 Buchs ZH | Parzelle |
| Buchs (ZH) | I5 | IG-HD | CH667799108013 | 2680 | 1564 | ja | Gheidstrasse 12.1, 8107 Buchs ZH | Nachbar (28 m) |
| Buchs (ZH) | I8 | IG-HD | CH739977107822 | 2933 | 2451 | ja | Furtbachstrasse 12, 8107 Buchs ZH | Nachbar (60 m) |
| Buchs (ZH) | OE | OE | CH367799108216 | 2852 | 2333 | nein | Badenerstrasse 1, 8107 Buchs ZH | Parzelle |
| Dällikon | W2/35 | W2 | CH295577795036 | 996 | 677 | ja | Chüefergasse 10, 8108 Dällikon | Nachbar (18 m) |
| Dällikon | W2/50 | W2 | CH995577715016 | 1794 | 1609 | ja | Bordacherstrasse 43, 8108 Dällikon | Nachbar (19 m) |
| Dällikon | W3/60 | W3 | CH467755507076 | 1821 | 291 | ja | Morgentalstrasse 10, 8108 Dällikon | Nachbar (23 m) |
| Dällikon | W3/65 | W3 | CH895577785029 | 2246 | 1093 | nein | Dänikerstrasse 18, 8108 Dällikon | Parzelle |
| Dällikon | WG3/60 | WG3 | CH458755775020 | 2793 | 4783 | ja | Alte Buchserstrasse 13.1, 8108 Dällikon | Nachbar (30 m) |
| Dällikon | K | K | CH875077785530 | 1923 | 817 | nein | Buchserstrasse 9, 8108 Dällikon | Parzelle |
| Dällikon | Z | Z | CH927776555046 | 854 | 1965 | nein | Grundacherstrasse 2, 8108 Dällikon | Parzelle |
| Dällikon | I 8 | IG-HD | CH975077725514 | 1591 | 3400 | ja | Industriestrasse 34, 8108 Dällikon | Nachbar (31 m) |
| Dällikon | OeB | OE | CH387755507738 | 1675 | 3087 | nein | Schulstrasse 6, 8108 Dällikon | Parzelle |
| Dänikon | W 1.2 | W1 | CH279077793544 | 198 | 865 | nein | Rainhaldenstrasse 3, 8114 Dänikon ZH | Parzelle |
| Dänikon | W 1.7 | W2 | CH549035777346 | 813 | 639 | nein | Oberdorfstrasse 15, 8114 Dänikon ZH | Parzelle |
| Dänikon | W 2.0 | W2 | CH519073357769 | 808 | 400 | nein | Im Bungertacher 9, 8114 Dänikon ZH | Parzelle |
| Dänikon | W 2.2 | W2 | CH893577749056 | 827 | 906 | ja | Alte Landstrasse 4, 8114 Dänikon ZH | Nachbar (36 m) |
| Dänikon | WG 2.0 | WG2 | CH287435907719 | 880 | 2418 | ja | Birchwiesstrasse 46, 8114 Dänikon ZH | Nachbar (28 m) |
| Dänikon | WG2 | WG2 | CH827771359048 | 485 | 2435 | nein | Furtbachstrasse 4b, 8114 Dänikon ZH | Parzelle |
| Dänikon | K | K | CH679077733523 | 796 | 1087 | nein | Oberdorfstrasse 1, 8114 Dänikon ZH | Parzelle |
| Dänikon | Qe | Q | CH319077357704 | 112 | 1267 | ja | Lettenring 10, 8114 Dänikon ZH | Nachbar (15 m) |
| Dänikon | G | IG-HD | CH907790743540 | 831 | 2554 | nein | Feldstrasse 12, 8114 Dänikon ZH | Parzelle |
| Dänikon | OE | OE | CH987335907702 | 848 | 15905 | nein | Schulhaus Rotflue 3, 8114 Dänikon ZH | Parzelle |
| Dorf | Wa20 | W1 | CH107769778158 | 1713 | 309 | ja | Trottenackerstrasse 20, 8458 Dorf | Nachbar (19 m) |
| Dorf | Wb20 | W2 | CH407769718171 | 1007 | 1021 | ja | Untere Buolistrasse 17, 8458 Dorf | Nachbar (22 m) |
| Dorf | KI | K | CH387581697792 | 1754 | 526 | ja | Breitestrasse 10.1, 8458 Dorf | Nachbar (11 m) |
| Dorf | KII | K | CH946981777957 | 1461 | 385 | nein | Schmittenstrasse 11, 8458 Dorf | Parzelle |
| Dorf | Oe | OE | CH127777816918 | 1393 | 1799 | nein | Hünikonerstrasse 14.1, 8458 Dorf | Parzelle |
| Dürnten | W 1.5 | W1 | CH167755358613 | 12285 | 1172 | ja | Loorenstrasse 19, 8635 Dürnten | Nachbar (44 m) |
| Dürnten | W 1.9 | W2 | CH427772553573 | 12926 | 1298 | ja | Breitenmattstrasse 26a, 8635 Dürnten | Nachbar (10 m) |
| Dürnten | W 2.3 | W2 | CH827709553519 | 12638 | 390 | ja | Rothausstrasse 14, 8635 Dürnten | Nachbar (21 m) |
| Dürnten | W 2.9 | W3 | CH258955773549 | 11492 | 798 | ja | Nauenstrasse 6a, 8632 Tann | Nachbar (15 m) |
| Dürnten | W/3.2 | W3 | CH835577359418 | 2156 | 1792 | nein | Hauptstrasse 44, 8632 Tann | Parzelle |
| Dürnten | WG 2.3 | WG2 | CH327709553592 | 12668 | 933 | ja | Spitzackerstrasse 21, 8635 Dürnten | Nachbar (7 m) |
| Dürnten | WG 2.9 | WG3 | CH707735915547 | 2619 | 1839 | ja | Hauptstrasse 15, 8632 Tann | Nachbar (17 m) |
| Dürnten | WG/3.2 | WG3 | CH535577350911 | 12694 | 901 | nein | Alte Tannerstrasse 22a, 8632 Tann | Parzelle |
| Dürnten | K | K | CH143555779807 | 2748 | 1220 | ja | Etzelstrasse 3, 8635 Dürnten | Nachbar (17 m) |
| Dürnten | G/5.0 | IG | CH335577357711 | 2341 | 1707 | nein | Bubikonerstrasse 41b, 8635 Dürnten | Parzelle |
| Dürnten | G 3.0 | IG-HD | CH707735905550 | 13497 | 261 | ja | Edikerstrasse 24a, 8635 Dürnten | Nachbar (18 m) |
| Dürnten | G5.0 | IG-HD | CH773577015521 | 13060 | 2189 | nein | Kreuzstrasse 6b, 8635 Dürnten | Parzelle |
| Dürnten | I 7.0 | IG-HD | CH195577953537 | 2614 | 1339 | ja | Tobelstrasse 9a, 8632 Tann | Nachbar (21 m) |
| Dürnten | Oe | OE | CH673577905579 | 13304 | 1730 | ja | Kirchenrainstrasse 4a, 8632 Tann | Nachbar (34 m) |
| Dürnten | Oe2 | OE | CH658955773510 | 13358 | 1365 | nein | Gibelackerstrasse 1a, 8635 Dürnten | Parzelle |
| Egg | W30 | W1 | CH267760407329 | 1191 | 1065 | ja | Sonnenhofstrasse 13, 8132 Egg b. Zürich | Nachbar (2 m) |
| Egg | W40 | W2 | CH188960407758 | 1884 | 899 | nein | Zelgmatt 31, 8132 Egg b. Zürich | Parzelle |
| Egg | W60 | W3 | CH489660407758 | 4070 | 1143 | nein | Im Leeacher 4, 8132 Hinteregg | Parzelle |
| Egg | WG40 | WG2 | CH158260774028 | 2327 | 508 | nein | Stifelwis 15, 8132 Hinteregg | Parzelle |
| Egg | WG60 | WG3 | CH874077296054 | 5561 | 1170 | ja | Im Hanselmaa 14, 8132 Egg b. Zürich | Nachbar (49 m) |
| Egg | KI 65 | K | CH757560774013 | 3682 | 748 | nein | Forchstrasse 182.1, 8132 Hinteregg | Parzelle |
| Egg | KII 65 | K | CH214079607734 | 511 | 1055 | nein | Forchstrasse 177, 8132 Hinteregg | Parzelle |
| Egg | Z 100 | Z | CH974077706091 | 661 | 1258 | nein | Forchstrasse 153, 8132 Egg b. Zürich | Parzelle |
| Egg | G6 | IG-HD | CH514096607770 | 4134 | 3458 | nein | Im Hanselmaa 18, 8132 Egg b. Zürich | Parzelle |
| Egg | ÖBA | OE | CH327775604060 | 1437 | 3600 | nein | Hotzenwise 2, 8133 Esslingen | Parzelle |
| Elgg | W1 | W1 | CH178277867044 | EL4736 | 942 | ja | Winzerstrasse 11.1, 8353 Elgg | Nachbar (12 m) |
| Elgg | W2A | W2 | CH827786708210 | EL5324 | 701 | ja | Kellerhofstrasse 3, 8353 Elgg | Nachbar (26 m) |
| Elgg | W2B | W2 | CH918283707751 | EL2794 | 463 | ja | Im Diener 2, 8353 Elgg | Nachbar (19 m) |
| Elgg | W2C | W2 | CH437077828109 | EL2971 | 811 | ja | Hertenstrasse 1, 8353 Elgg | Nachbar (23 m) |
| Elgg | W3 | W3 | CH878277807018 | EL3477 | 1408 | nein | Im Stutz 3, 8353 Elgg | Parzelle |
| Elgg | GW3 | WG3 | CH788970827726 | EL2190 | 2022 | nein | St. Gallerstrasse 6, 8353 Elgg | Parzelle |
| Elgg | WG3 | WG3 | CH548270778532 | EL4374 | 1036 | ja | Florastrasse 2, 8353 Elgg | Nachbar (13 m) |
| Elgg | KIV | K | CH234677267130 | HS345 | 820 | nein | Schulstrasse 10, 8354 Dickbuch | Parzelle |
| Elgg | Kl | K | CH467770829811 | EL88 | 724 | ja | Friedweg 11.1, 8353 Elgg | Nachbar (37 m) |
| Elgg | Kll | K | CH478277877036 | EL4415 | 3516 | ja | Gerbestrasse 18, 8353 Elgg | Nachbar (32 m) |
| Elgg | Klll | K | CH148270779957 | EL3636 | 708 | ja | Haldenwiesstrasse 7.1, 8353 Elgg | Nachbar (20 m) |
| Elgg | KV | K | CH157146772677 | HS284 | 551 | nein | Rebenstrasse 18, 8354 Dickbuch | Parzelle |
| Elgg | I1 | IG | CH887270827763 | EL5496 | 5056 | nein | Frauenfelderstrasse 9.1, 8523 Hagenbuch ZH | Parzelle |
| Elgg | I2 | IG | CH207782887079 | EL4795 | 972 | nein | St. Gallerstrasse 5, 8353 Elgg | Parzelle |
| Elgg | G1 | IG-HD | CH718288707774 | EL4884 | 1108 | ja | Obermühle 14b, 8353 Elgg | Nachbar (21 m) |
| Elgg | Oe | OE | CH667770827662 | EL2959 | 1471 | nein | Gerbestrasse 1, 8353 Elgg | Parzelle |
| Ellikon an der Thur | W1 | W1 | CH887105057733 | 675 | 739 | ja | Römerstrasse 15, 8548 Ellikon an der Thur | Nachbar (20 m) |
| Ellikon an der Thur | W2 | W2 | CH830577057126 | 1620 | 15074 | nein | Bergstrasse 37.3, 8548 Ellikon an der Thur | Parzelle |
| Ellikon an der Thur | K | K | CH107705730543 | 1322 | 677 | ja | Mühlehaldenstrasse 2, 8548 Ellikon an der Thur | Nachbar (18 m) |
| Ellikon an der Thur | G | IG-eHD | CH830577057720 | 1527 | 1917 | nein | Bergwisstrasse 10.1, 8548 Ellikon an der Thur | Parzelle |
| Ellikon an der Thur | Oe | OE | CH540505777389 | 1239 | 15988 | nein | Islikonerstrasse 5, 8548 Ellikon an der Thur | Parzelle |
| Elsau | W1 | W1 | CH318070587774 | 2748 | 692 | ja | Untere Egg 2, 8352 Elsau | Nachbar (3 m) |
| Elsau | W2A | W2 | CH267758808710 | 2006 | 762 | ja | Gottfried Keller-Strasse 10, 8352 Elsau | Nachbar (6 m) |
| Elsau | W2B | W2 | CH718087587776 | 2470 | 690 | nein | Gotthelfstrasse 16, 8352 Elsau | Parzelle |
| Elsau | W3 | W3 | CH407780825859 | 2122 | 554 | ja | Sternenweg 10, 8352 Elsau | Nachbar (27 m) |
| Elsau | K | K | CH989858807723 | 4041 | 637 | ja | Kirchgasse 4, 8352 Elsau | Nachbar (10 m) |
| Elsau | K Fu | K | CH148058778044 | 1607 | 337 | nein | Fulau 12, 8352 Elsau | Parzelle |
| Elsau | K OS | K | CH707780995803 | 4284 | 1161 | nein | Oberschnasberg 3, 8352 Elsau | Parzelle |
| Elsau | G l | IG-eHD | CH878077835875 | 2530 | 2284 | ja | Rümikerstrasse 7, 8352 Elsau | Nachbar (142 m) |
| Elsau | G ll | IG-eHD | CH135877808351 | 2725 | 432 | ja | Im Halbiacker 15, 8352 Elsau | Nachbar (76 m) |
| Elsau | G lll | IG-eHD | CH187758807786 | 4205 | 2203 | ja | Im Tubental 5.1, 8352 Elsau | Nachbar (18 m) |
| Elsau | Oe | OE | CH535877807025 | 2693 | 4783 | ja | Niderwis 5.1, 8352 Elsau | Nachbar (95 m) |
| Embrach | W2A1 | W2 | CH207738784842 | 1339 | 955 | ja | Im Haller 5, 8424 Embrach | Nachbar (20 m) |
| Embrach | W2A2 | W2 | CH173877884884 | 2891 | 795 | nein | Winklerstrasse 21, 8424 Embrach | Parzelle |
| Embrach | W2B | W2 | CH473877764818 | 3090 | 293 | ja | Unterhaldenweg 11, 8424 Embrach | Nachbar (12 m) |
| Embrach | W3 | W3 | CH743848777502 | 2750 | 967 | ja | Schützenhausstrasse 115, 8424 Embrach | Nachbar (37 m) |
| Embrach | W4 | W4 | CH373877794843 | 2072 | 666 | ja | Rosenweg 5, 8424 Embrach | Nachbar (8 m) |
| Embrach | WG2 | WG2 | CH373877884816 | 3348 | 859 | ja | Stationsstrasse 5.1, 8424 Embrach | Nachbar (20 m) |
| Embrach | WG3 | WG3 | CH667748387703 | 1040 | 1861 | nein | Illingerstrasse 70.2, 8424 Embrach | Parzelle |
| Embrach | K2 | K | CH273877764886 | 3139 | 520 | ja | Oberdorfstrasse 21, 8424 Embrach | Nachbar (19 m) |
| Embrach | KB | K | CH867748389514 | 4472 | 508 | nein | Betzentalstrasse 75, 8424 Embrach | Parzelle |
| Embrach | Z4 | Z | CH173877794814 | 2233 | 2131 | ja | Bahnstrasse 11, 8424 Embrach | Nachbar (10 m) |
| Embrach | Q2 | Q | CH657048773801 | 1791 | 370 | ja | In Langwise 11, 8424 Embrach | Nachbar (54 m) |
| Embrach | Q4 | Q | CH658448773811 | 1594 | 1580 | ja | Im Feld 13.1, 8424 Embrach | Nachbar (27 m) |
| Embrach | IA | IG-HD | CH227795483849 | 4637 | 759 | ja | Hardstrasse 8.3, 8424 Embrach | Nachbar (49 m) |
| Embrach | IB | IG-HD | CH427779483828 | 2035 | 1521 | ja | Lochackerstrasse 4, 8424 Embrach | Nachbar (19 m) |
| Embrach | G | IG-eHD | CH834877389897 | 3915 | 1338 | ja | Tannenstrasse 98, 8424 Embrach | Nachbar (60 m) |
| Embrach | OeB | OE | CH513877487740 | 2360 | 4309 | nein | Steinackerweg 22, 8424 Embrach | Parzelle |
| Fällanden | W1 | W1 | CH675677873922 | 5108 | 852 | ja | Bergstrasse 12, 8117 Fällanden | Nachbar (17 m) |
| Fällanden | W2D | W2 | CH957539775621 | 1461 | 781 | ja | Säntisstrasse 1, 8118 Pfaffhausen | Nachbar (14 m) |
| Fällanden | W2L | W2 | CH459939775628 | 4692 | 924 | ja | Alte Zürichstrasse 3, 8118 Pfaffhausen | Nachbar (7 m) |
| Fällanden | W3D | W3 | CH833977568607 | 2403 | 2058 | nein | In der Müseren 12, 8118 Pfaffhausen | Parzelle |
| Fällanden | W3L | W3 | CH915690397707 | 4708 | 3232 | ja | Im Gatter 8a, 8121 Benglen | Nachbar (11 m) |
| Fällanden | WG3D | WG3 | CH615673397768 | 4296 | 414 | ja | Huebwisstrasse 15, 8117 Fällanden | Nachbar (14 m) |
| Fällanden | WG3L | WG3 | CH658439775674 | 2691 | 1791 | ja | Bodenacherstrasse 52, 8121 Benglen | Nachbar (19 m) |
| Fällanden | KA | K | CH733977568938 | 1778 | 622 | nein | Schwerzenbachstrasse 4, 8117 Fällanden | Parzelle |
| Fällanden | KB | K | CH145639777493 | 4326 | 977 | nein | Toktergass 7, 8117 Fällanden | Parzelle |
| Fällanden | KC | K | CH189039567775 | 4812 | 1179 | nein | Maurstrasse 66, 8117 Fällanden | Parzelle |
| Fällanden | G1 | IG-HD | CH645639777816 | 3384 | 856 | ja | Bruggacherstrasse 14, 8117 Fällanden | Nachbar (20 m) |
| Fällanden | G2 | IG-HD | CH557739775606 | 2337 | 1708 | nein | Industriestrasse 7, 8117 Fällanden | Parzelle |
| Fällanden | OeB | OE | CH159139775655 | 5056 | 3521 | nein | Sunnetalstrasse 2c, 8117 Fällanden | Parzelle |
| Fehraltorf | W1.5 | W2 | CH267764227644 | 1574 | 1112 | ja | Chriesbaumweidstrasse 5, 8320 Fehraltorf | Nachbar (9 m) |
| Fehraltorf | W2.1 | W2 | CH112281647739 | 4485 | 797 | nein | Sagenrainstrasse 44, 8320 Fehraltorf | Parzelle |
| Fehraltorf | W2.7 | W3 | CH127785642244 | 2754 | 1364 | ja | Obermülistrasse 51, 8320 Fehraltorf | Nachbar (25 m) |
| Fehraltorf | WG2.7 | WG3 | CH412280647743 | 4963 | 1329 | ja | Bahnhofstrasse 16, 8320 Fehraltorf | Nachbar (21 m) |
| Fehraltorf | KA | K | CH472277836425 | 4988 | 1092 | nein | Kempttalstrasse 56, 8320 Fehraltorf | Parzelle |
| Fehraltorf | KB | K | CH812285647756 | 4983 | 981 | nein | Usterstrasse 2, 8320 Fehraltorf | Parzelle |
| Fehraltorf | G1 | IG-eHD | CH112279647757 | 4298 | 959 | ja | Luppmenstrasse 1, 8320 Fehraltorf | Nachbar (15 m) |
| Fehraltorf | G2 | IG-eHD | CH107722806404 | 2166 | 1112 | nein | Alte Wermatswilerstrasse 4, 8320 Fehraltorf | Parzelle |
| Fehraltorf | I | IG-eHD | CH457364772254 | 4466 | 1902 | ja | Allmendstrasse 30, 8320 Fehraltorf | Nachbar (33 m) |
| Fehraltorf | öB | OE | CH972277836449 | 2393 | 10859 | nein | Schulhausstrasse 20, 8320 Fehraltorf | Parzelle |
| Geroldswil | W 1.3 | W1 | CH787927897780 | 137 | 739 | ja | Höhenstrasse 6, 8954 Geroldswil | Nachbar (28 m) |
| Geroldswil | W 1.6 | W2 | CH407789742733 | 1338 | 427 | ja | Dorfstrasse 34a, 8954 Geroldswil | Nachbar (13 m) |
| Geroldswil | W 2.6 | W3 | CH707789892780 | 1225 | 2003 | ja | Lenggenbachstrasse 10, 8951 Fahrweid | Nachbar (13 m) |
| Geroldswil | WG 2.0 | WG2 | CH792777718925 | 1869 | 833 | nein | Buebenaustrasse 12, 8954 Geroldswil | Parzelle |
| Geroldswil | WG 3.2 | WG3 | CH207789732707 | 1243 | 1434 | nein | Limmattalstrasse 51, 8954 Geroldswil | Parzelle |
| Geroldswil | Z 3.6 | Z | CH592777708996 | 1859 | 1907 | nein | Huebwiesenstrasse 35, 8954 Geroldswil | Parzelle |
| Geroldswil | Z 4.5 | Z | CH232777897064 | 1834 | 775 | ja | Gemeindehausstrasse 1, 8954 Geroldswil | Nachbar (26 m) |
| Geroldswil | G 4.5 | IG-HD | CH178977742731 | 1264 | 1943 | ja | Chrummacherstrasse 8, 8954 Geroldswil | Nachbar (42 m) |
| Grüningen | W1/25 | W1 | CH333477107870 | 1203 | 911 | nein | Hansenburg 7.1, 8627 Grüningen | Parzelle |
| Grüningen | W2/50 | W2 | CH441034778308 | 1030 | 782 | ja | am Binzikerbach 22.1, 8627 Grüningen | Nachbar (11 m) |
| Grüningen | W3/65 | W3 | CH693477701049 | 1807 | 1395 | ja | Stägacher 10, 8627 Grüningen | Nachbar (17 m) |
| Grüningen | K1 | K | CH733477108920 | 100 | 495 | ja | Stedtligass 28, 8627 Grüningen | Nachbar (8 m) |
| Grüningen | K2/50 | K | CH867734108243 | 1901 | 605 | ja | Itziker Dorfwisen 25, 8627 Grüningen | Nachbar (43 m) |
| Grüningen | K2/65 | K | CH793477861064 | 1852 | 653 | ja | Binziker-Str. 80, 8627 Grüningen | Nachbar (24 m) |
| Grüningen | G/5 | IG-HD | CH133477108237 | 1924 | 1986 | nein | Industrie-Str. 10.1, 8627 Grüningen | Parzelle |
| Grüningen | öBA | OE | CH257034771097 | 2797 | 2785 | nein | Niderwis-Str. 6, 8627 Grüningen | Parzelle |
| Hedingen | W 1.0 | W1 | CH775677786289 | 123 | 872 | ja | Frohmoosstrasse 36.1, 8908 Hedingen | Nachbar (13 m) |
| Hedingen | W 1.6 | W2 | CH627774625642 | 1372 | 909 | ja | Im Zelgliacher 5, 8908 Hedingen | Nachbar (5 m) |
| Hedingen | W 2.0 | W2 | CH715676627735 | 1586 | 985 | ja | Kaltackerstrasse 4, 8908 Hedingen | Nachbar (29 m) |
| Hedingen | W 2.5 | W3 | CH907756756225 | 1445 | 1107 | nein | Widenacherstrasse 7, 8908 Hedingen | Parzelle |
| Hedingen | WG 2.0 | WG2 | CH367762568019 | 2201 | 1044 | nein | Im Chreuel 2, 8908 Hedingen | Parzelle |
| Hedingen | WG 2.5 | WG3 | CH936277567938 | 295 | 1540 | nein | Affolternstrasse 36, 8908 Hedingen | Parzelle |
| Hedingen | WG 2.9 | WG3 | CH275677836250 | 2549 | 715 | ja | Hintere Bahnhofstrasse 10, 8908 Hedingen | Nachbar (8 m) |
| Hedingen | K | K | CH375677806225 | 2183 | 983 | ja | Trottenweg 8, 8908 Hedingen | Nachbar (12 m) |
| Hedingen | KW | K | CH175677816290 | 2394 | 1277 | nein | Ismatt 19, 8908 Hedingen | Parzelle |
| Hedingen | KWF | K | CH107756836279 | 2523 | 1807 | nein | Frohmoos 1, 8908 Hedingen | Parzelle |
| Hedingen | I | IG-HD | CH245662777644 | 1637 | 1983 | nein | Maienbrunnenstrasse 12, 8908 Hedingen | Parzelle |
| Hedingen | Ö | OE | CH167762567196 | 2648 | 13094 | nein | Güpfstrasse 15b, 8908 Hedingen | Parzelle |
| Herrliberg | W2/1.0 | W2 | CH971477823506 | 5486 | 1334 | ja | Findlingstrasse 3, 8704 Herrliberg | Nachbar (20 m) |
| Herrliberg | W2/1.3 | W2 | CH157635771453 | 6137 | 899 | ja | Sportweg 5, 8704 Herrliberg | Nachbar (34 m) |
| Herrliberg | W2/1.7 | W2 | CH933577149997 | 4502 | 1236 | ja | Forchstrasse 11, 8704 Herrliberg | Nachbar (27 m) |
| Herrliberg | W3/2.7 | W3 | CH211485357778 | 5446 | 1326 | ja | Felsenaustrasse 4, 8704 Herrliberg | Nachbar (16 m) |
| Herrliberg | KD | K | CH867735147034 | 2289 | 659 | nein | Dorf 16, 8704 Herrliberg | Parzelle |
| Herrliberg | Z3/2.7 | Z | CH589135147774 | 6826 | 351 | ja | Alte Dorfstrasse 21, 8704 Herrliberg | Nachbar (14 m) |
| Herrliberg | OeB | OE | CH888135147748 | 3975 | 1493 | nein | Schulhausstrasse 36.1, 8704 Herrliberg | Parzelle |
| Hinwil | W/1.6 | W2 | CH707717960946 | 831 | 612 | ja | Langenrainstrasse 1, 8340 Hinwil | Nachbar (9 m) |
| Hinwil | W/1.8 | W2 | CH971777950909 | 1227 | 598 | ja | Alpenblickstrasse 16a, 8340 Hinwil | Nachbar (15 m) |
| Hinwil | W/2.0 | W2 | CH230977178275 | 1741 | 841 | nein | Kiesacker 7, 8340 Hinwil | Parzelle |
| Hinwil | W/2.6 | W3 | CH207717120980 | 3086 | 614 | nein | Friedhofstrasse 1, 8340 Hinwil | Parzelle |
| Hinwil | WG/2.6 | WG3 | CH730977178004 | 7020 | 1205 | ja | Zürichstrasse 45.2, 8340 Hinwil | Nachbar (24 m) |
| Hinwil | K2 | K | CH952809771747 | 7919 | 667 | ja | Badstrasse 15d, 8340 Hinwil | Nachbar (5 m) |
| Hinwil | K3 | K | CH350609771769 | 7331 | 804 | nein | Walderstrasse 22, 8340 Hinwil | Parzelle |
| Hinwil | Z/3.5 | Z | CH127727091757 | 7830 | 1152 | nein | Bahnhofstrasse 12, 8340 Hinwil | Parzelle |
| Hinwil | Z/5.0 | Z | CH207717180962 | 3722 | 2773 | ja | Fabrikstrasse 3, 8340 Hinwil | Nachbar (55 m) |
| Hinwil | Q | Q | CH511703097732 | 7590 | 1966 | ja | Wihaldenstrasse 3, 8340 Hinwil | Nachbar (16 m) |
| Hinwil | IG/5 | IG | CH467709178193 | 6541 | 15666 | nein | Im Tobel 6, 8340 Hinwil | Parzelle |
| Hinwil | IG/5 | IG-HD | CH281609177701 | 8529 | 1249 | ja | Heuweidlistrasse 23, 8340 Hinwil | Nachbar (14 m) |
| Hinwil | IG/7 | IG-HD | CH490977051710 | 3983 | 2056 | ja | Industriestrasse 5.2, 8340 Hinwil | Nachbar (26 m) |
| Hinwil | OeB | OE | CH971777080976 | 215 | 4537 | nein | Felsenhofstrasse 6, 8340 Hinwil | Parzelle |
| Hochfelden | W 1 | W1 | CH727778843227 | 199 | 618 | nein | Haldenstrasse 16, 8182 Hochfelden | Parzelle |
| Hochfelden | W 2 | W2 | CH613274847787 | 899 | 967 | ja | Wisacherweg 2.1, 8182 Hochfelden | Nachbar (13 m) |
| Hochfelden | WG2 | WG2 | CH143284777940 | 315 | 561 | nein | Steigstrasse 3, 8182 Hochfelden | Parzelle |
| Hochfelden | K | K | CH157584773209 | 85 | 598 | ja | Dorfstrasse 2, 8182 Hochfelden | Nachbar (10 m) |
| Hochfelden | QE | Q | CH843284777005 | 393 | 839 | nein | Brestenbühlstrasse 44, 8182 Hochfelden | Parzelle |
| Hochfelden | G | IG-HD | CH357984773227 | 341 | 4974 | nein | Langmattstrasse 10.4, 8182 Hochfelden | Parzelle |
| Hochfelden | Oe | OE | CH798477743286 | 912 | 4729 | nein | Bülacherstrasse 2a, 8182 Hochfelden | Parzelle |
| Hüttikon | W1.2 | W1 | CH597277709044 | 474 | 885 | ja | Lochackerstrasse 8, 8115 Hüttikon | Nachbar (6 m) |
| Hüttikon | W1.5 | W1 | CH279077797207 | 349 | 471 | ja | Brunnenwisstrasse 38, 8115 Hüttikon | Nachbar (14 m) |
| Hüttikon | W1.9 | W1 | CH979077737278 | 689 | 2644 | nein | Chriesbaumstrasse 7, 8115 Hüttikon | Parzelle |
| Hüttikon | WG | WG2 | CH287172907758 | 549 | 577 | nein | Mäsjuten 8, 8115 Hüttikon | Parzelle |
| Hüttikon | K | K | CH427777729019 | 14 | 796 | ja | Poststrasse 4.1, 8115 Hüttikon | Nachbar (12 m) |
| Illnau-Effretikon | W 1.3 | W2 | CH827786578348 | IE2869 | 689 | nein | Oberholzstrasse 35, 8307 Effretikon | Parzelle |
| Illnau-Effretikon | W 1.7 | W2 | CH748357777267 | IE5163 | 2024 | ja | Ebnetstrasse 18, 8308 Illnau | Nachbar (7 m) |
| Illnau-Effretikon | W 2.2 | W3 | CH135777837973 | IE2421 | 1690 | ja | Mythenstrasse 7, 8308 Illnau | Nachbar (13 m) |
| Illnau-Effretikon | W 2.6 | W3 | CH948357770962 | IE491 | 1486 | ja | Vogelbuckstrasse 22, 8307 Effretikon | Nachbar (15 m) |
| Illnau-Effretikon | W 3.0 | W4 | CH207783995750 | IE145 | 624 | nein | Hagenacherstrasse 20, 8307 Effretikon | Parzelle |
| Illnau-Effretikon | WG 2.8 | WG3 | CH780357837737 | IE4016 | 1972 | nein | Schlimpergstrasse 33, 8307 Effretikon | Parzelle |
| Illnau-Effretikon | WG 3.2 | WG4 | CH135777838369 | IE7709 | 428 | ja | Büelstrasse 1.1, 8307 Effretikon | Nachbar (9 m) |
| Illnau-Effretikon | K I | K | CH458257778307 | IE4349 | 397 | ja | Hauptstrasse 1, 8307 Effretikon | Nachbar (22 m) |
| Illnau-Effretikon | K II | K | CH443487777159 | IE8255 | 3375 | ja | Bodenacherweg 1, 8314 Kyburg | Nachbar (17 m) |
| Illnau-Effretikon | K III | K | CH207734778742 | KY57 | 871 | ja | Hinterdorfstrasse 16, 8314 Kyburg | Nachbar (2 m) |
| Illnau-Effretikon | Z 3.3 | Z | CH967757830548 | IE232 | 916 | nein | Rikonerstrasse 24, 8307 Effretikon | Parzelle |
| Illnau-Effretikon | Z 4.0 | Z | CH248357770513 | IE7655 | 1821 | ja | Rikonerstrasse 6, 8307 Effretikon | Nachbar (18 m) |
| Illnau-Effretikon | I 5.0 | IG | CH395777238383 | KY8044 | 2022 | nein | Mülau 1, 8482 Sennhof (Winterthur) | Parzelle |
| Illnau-Effretikon | I 5.0 | IG-HD | CH535777832093 | IE7411 | 2510 | nein | Länggstrasse 17, 8308 Illnau | Parzelle |
| Illnau-Effretikon | I 8.0 | IG-HD | CH358357778314 | IE3997 | 2663 | ja | Vogelsangstrasse 14.4, 8307 Effretikon | Nachbar (21 m) |
| Illnau-Effretikon | I 8.0 | IG-eHD | CH107783245718 | IE8105 | 317 | nein | Im Langhag 2, 8307 Effretikon | Nachbar (98 m) |
| Illnau-Effretikon | Ö II | OE | CH995777098318 | IE505 | 3053 | nein | Brüttenerstrasse 20, 8307 Effretikon | Parzelle |
| Illnau-Effretikon | Ö III | OE | CH548357779713 | IE2861 | 3436 | ja | Sportplatzstrasse 4.1, 8307 Effretikon | Nachbar (64 m) |
| Illnau-Effretikon | Ö IV | OE | CH848357770008 | IE1552 | 16249 | nein | Pfäffikonerstrasse 47c, 8307 Effretikon | Parzelle |
| Kappel am Albis | W2 | W2 | CH367766418721 | 1634 | 742 | ja | Obstgarten 4, 8926 Kappel am Albis | Nachbar (21 m) |
| Kappel am Albis | KA | K | CH814174667724 | 1270 | 2135 | nein | Kappelerhof 4d, 8926 Kappel am Albis | Parzelle |
| Kappel am Albis | KB | K | CH336677417586 | 1414 | 732 | nein | Rifferswilerstrasse 3, 8926 Hauptikon | Parzelle |
| Kappel am Albis | OE | OE | CH596677734152 | 1219 | 2953 | nein | Lindenfeld 2a, 8926 Kappel am Albis | Parzelle |
| Kleinandelfingen | W2/20 | W2 | CH773877700970 | 2263 | 890 | nein | Zelglistrasse 7, 8453 Alten | Parzelle |
| Kleinandelfingen | W2/25 | W2 | CH367709387570 | 1537 | 1148 | ja | Unterloostrasse 6, 8461 Oerlingen | Nachbar (13 m) |
| Kleinandelfingen | WG2/25 | WG2 | CH558209773862 | 2865 | 1460 | nein | Hälderstrasse 3, 8451 Kleinandelfingen | Parzelle |
| Kleinandelfingen | KA | K | CH588309387764 | 2640 | 834 | nein | Schaffhauserstrasse 36, 8451 Kleinandelfingen | Parzelle |
| Kleinandelfingen | KB | K | CH430977388637 | 3593 | 1069 | nein | Schaffhauserstrasse 53.1, 8461 Oerlingen | Parzelle |
| Kleinandelfingen | GIII | IG | CH927786093809 | 3501 | 3440 | nein | Werkhofstrasse 6, 8451 Kleinandelfingen | Parzelle |
| Kleinandelfingen | GI | IG-HD | CH507738840958 | 3293 | 2685 | nein | Gewerbestrasse 11, 8451 Kleinandelfingen | Parzelle |
| Kleinandelfingen | GII | IG-HD | CH713886097708 | 3474 | 1000 | nein | Hauserstrasse 35, 8451 Kleinandelfingen | Parzelle |
| Kleinandelfingen | öBA | OE | CH213880097738 | 2952 | 2470 | nein | Spühlbuck 10, 8451 Kleinandelfingen | Parzelle |
| Laufen-Uhwiesen | W1/20 | W1 | CH778477892021 | 2499 | 795 | ja | Rebhofstrasse 12, 8248 Uhwiesen | Nachbar (27 m) |
| Laufen-Uhwiesen | W2/30 | W2 | CH307784812001 | 2801 | 822 | ja | Dorfstrasse 67.2, 8248 Uhwiesen | Nachbar (14 m) |
| Laufen-Uhwiesen | W2/40 | W2 | CH918480207777 | 2604 | 996 | nein | Mörlerstrasse 20, 8248 Uhwiesen | Parzelle |
| Laufen-Uhwiesen | WG2/40 | WG2 | CH518480207719 | 2696 | 1822 | ja | Wassergasse 7, 8248 Uhwiesen | Nachbar (47 m) |
| Laufen-Uhwiesen | K | K | CH578477732040 | 1045 | 409 | ja | Schnidergasse 7.1, 8248 Uhwiesen | Nachbar (5 m) |
| Laufen-Uhwiesen | öB | OE | CH978477872056 | 1423 | 1532 | nein | Chlosterbergstrasse 48, 8248 Uhwiesen | Parzelle |
| Lindau | W2/1.3 | W2 | CH767701548545 | 2199 | 375 | ja | Neuhofstrasse 25, 8315 Lindau | Nachbar (22 m) |
| Lindau | W2/1.5 | W2 | CH630177549234 | 3540 | 528 | ja | Blankenwis 37, 8312 Winterberg ZH | Nachbar (17 m) |
| Lindau | W3/2.0 | W3 | CH407754900135 | 3214 | 1164 | nein | Hinterrietstrasse 9, 8317 Tagelswangen | Parzelle |
| Lindau | W3/2.2 | W3 | CH407754720189 | 2446 | 1041 | ja | Geren 2.1, 8317 Tagelswangen | Nachbar (16 m) |
| Lindau | W3/2.7 | W3 | CH157801775471 | 2673 | 6966 | nein | Rikonerstrasse 12, 8310 Grafstal | Parzelle |
| Lindau | W4/3.5 | W4 | CH175477760126 | 1136 | 1872 | nein | Oberwis 4.1, 8317 Tagelswangen | Parzelle |
| Lindau | WG2/1.3 | WG2 | CH215484017779 | 2335 | 2247 | nein | Tagelswangerstrasse 20, 8315 Lindau | Parzelle |
| Lindau | WG3/2.0 | WG3 | CH490177775470 | 2920 | 2515 | nein | Winterthurerstrasse 11, 8310 Kemptthal | Parzelle |
| Lindau | WG3/2.7 | WG3 | CH730177547616 | 1062 | 385 | ja | Zürcherstrasse 23.1, 8317 Tagelswangen | Nachbar (32 m) |
| Lindau | K1 | K | CH527786015456 | 832 | 316 | ja | Lättenstrasse 2.2, 8315 Lindau | Nachbar (12 m) |
| Lindau | K2 | K | CH767701549238 | 3387 | 945 | ja | Schulweg 19, 8310 Grafstal | Nachbar (22 m) |
| Lindau | Q1 | Q | CH130177549705 | 2023 | 9559 | nein | Fischeracherstrasse 6, 8315 Lindau | Parzelle |
| Lindau | Q2 | Q | CH407754780171 | 2736 | 13248 | nein | Floraweg 3, 8310 Grafstal | Parzelle |
| Lindau | I | IG | CH730177547913 | 3593 | 1814 | ja | Pfäffikerstrasse 27, 8310 Kemptthal | Nachbar (15 m) |
| Lindau | G3a | IG-HD | CH790177715483 | 1624 | 1179 | ja | Alte Poststrasse 1.1, 8310 Kemptthal | Nachbar (56 m) |
| Lindau | G3b | IG-HD | CH975477980176 | 3411 | 3276 | ja | Neustadtstrasse 5, 8317 Tagelswangen | Nachbar (49 m) |
| Lindau | G4 | IG-HD | CH359801775445 | 2876 | 413 | nein | Brüttenerstrasse 1, 8315 Lindau | Parzelle |
| Lindau | Oe | OE | CH667701549173 | 3377 | 1367 | nein | Schulweg 15, 8310 Grafstal | Parzelle |
| Lufingen | W1 30% | W1 | CH157135776243 | 251 | 4309 | ja | Augwilerstrasse 55.1, 8426 Lufingen | Nachbar (11 m) |
| Lufingen | W2 35% | W2 | CH827770356285 | 1400 | 333 | nein | Moosbrunnenstrasse 158, 8426 Lufingen | Parzelle |
| Lufingen | W2 45% | W2 | CH787735627746 | 1002 | 1338 | nein | Huswisenstrasse 5, 8426 Lufingen | Parzelle |
| Lufingen | WG2 45% | WG2 | CH346235777790 | 1097 | 1031 | nein | Birchrainstrasse 5, 8426 Lufingen | Parzelle |
| Lufingen | K2 | K | CH816277357708 | 1018 | 1243 | ja | Grosszelgstrasse 11.1, 8426 Lufingen | Nachbar (36 m) |
| Lufingen | G4 | IG-HD | CH376277873563 | 1538 | 6051 | nein | Zürcherstrasse 53, 8426 Lufingen | Parzelle |
| Lufingen | Oe | OE | CH276277733542 | 470 | 2794 | nein | Hintermarchlenstrasse 3, 8426 Lufingen | Parzelle |
| Maschwanden | K | K | CH157319775543 | 1150 | 846 | ja | Dorfstrasse 59a.1, 8933 Maschwanden | Nachbar (19 m) |
| Maur | W1/25 | W1 | CH527792301551 | 6874 | 980 | ja | Im Aeglister 4, 8124 Maur | Nachbar (15 m) |
| Maur | W2/35 | W2 | CH807715093076 | 5745 | 541 | nein | Bergholzweg 30, 8123 Ebmatingen | Parzelle |
| Maur | W2/45 | W2 | CH667730150119 | 6418 | 1050 | ja | In der Weid 1, 8122 Binz | Nachbar (13 m) |
| Maur | W3/60 | W3 | CH807715703087 | 4560 | 1786 | nein | Tägernstrasse 11, 8127 Forch | Parzelle |
| Maur | WG2/45 | WG2 | CH727719301558 | 8557 | 1353 | ja | Aeschstrasse 195, 8123 Ebmatingen | Nachbar (21 m) |
| Maur | WG3/60 | WG3 | CH867730157076 | 3530 | 679 | ja | Forchstrasse 114.1, 8127 Forch | Nachbar (20 m) |
| Maur | K | K | CH471577763075 | 5704 | 906 | ja | Kirchrain 1, 8124 Maur | Nachbar (10 m) |
| Maur | KA | K | CH941530770709 | 760 | 833 | nein | Stuhlenstrasse 38e, 8123 Ebmatingen | Parzelle |
| Maur | G1 | IG-HD | CH893077971503 | 4950 | 1065 | nein | Fällandenstrasse 16, 8124 Maur | Parzelle |
| Maur | G2 | IG-HD | CH941530779518 | 6987 | 1873 | nein | Lohwisstrasse 30, 8123 Ebmatingen | Parzelle |
| Maur | ÖB | OE | CH267730158274 | 8952 | 4758 | ja | Looren 1, 8127 Forch | Nachbar (79 m) |
| Meilen | W 1.0 | W2 | CH307765936888 | 10024 | 1174 | nein | Seestrasse 334, 8706 Meilen | Parzelle |
| Meilen | W 1.4 | W2 | CH476577966882 | 8079 | 958 | ja | In der Appenhalten 36, 8706 Meilen | Nachbar (26 m) |
| Meilen | W 1.8 | W2 | CH576577966848 | 7219 | 861 | nein | Rebweg 5, 8706 Meilen | Parzelle |
| Meilen | W 2.2 | W3 | CH589968657787 | 9088 | 542 | ja | Nadelstrasse 34, 8706 Meilen | Nachbar (25 m) |
| Meilen | W 2.4 | W3 | CH696877076541 | 9893 | 740 | nein | Dorfstrasse 174, 8706 Meilen | Parzelle |
| Meilen | W 2.6 | W4 | CH976577896830 | 10000 | 1027 | nein | Ländischstrasse 146, 8706 Meilen | Parzelle |
| Meilen | WG 1.4 | WG2 | CH836877659759 | 9391 | 2791 | nein | General-Wille-Strasse 372, 8706 Meilen | Parzelle |
| Meilen | WG 2.2 | WG3 | CH836877658769 | 6957 | 472 | ja | Burgstrasse 29, 8706 Meilen | Nachbar (43 m) |
| Meilen | WG 2.4 | WG3 | CH907765896890 | 10089 | 1048 | nein | General-Wille-Strasse 330, 8706 Meilen | Parzelle |
| Meilen | WG 2.8 | WG4 | CH827705686583 | 10585 | 1691 | ja | Alte Landstrasse 30, 8706 Meilen | Nachbar (24 m) |
| Meilen | K 2 | K | CH576577046833 | 11747 | 925 | ja | Johannes-Aeppli-Strasse 1, 8706 Meilen | Nachbar (18 m) |
| Meilen | K 3 | K | CH196877106508 | 12018 | 825 | nein | Schulhausstrasse 4, 8706 Meilen | Parzelle |
| Meilen | Z 3.2 | Z | CH881368657776 | 12480 | 3073 | nein | General-Wille-Strasse 59, 8706 Meilen | Parzelle |
| Meilen | Z 4.5 | Z | CH236877650465 | 10202 | 1229 | nein | Rosengartenstrasse 11, 8706 Meilen | Parzelle |
| Meilen | QEZ | Q | CH776577916892 | 9656 | 422 | nein | Tobelweg 56, 8706 Meilen | Parzelle |
| Meilen | G 2.5 | IG-HD | CH687768657765 | 11971 | 1940 | nein | Gruebstrasse 93, 8706 Meilen | Parzelle |
| Meilen | I 9.0 | IG-HD | CH927795686515 | 10387 | 2197 | nein | Stelzenstrasse 30, 8706 Meilen | Parzelle |
| Meilen | G 5.0 | IG-eHD | CH436877650494 | 11462 | 2346 | nein | Seestrasse 1015, 8706 Meilen | Parzelle |
| Meilen | Oe | OE | CH227790686507 | 9052 | 4539 | nein | Schönacherfussweg 12.1, 8706 Meilen | Parzelle |
| Neerach | W1 | W1 | CH387696367729 | 125 | 865 | nein | Heitligstrasse 18, 8173 Neerach | Parzelle |
| Neerach | W2a | W2 | CH467796367832 | 604 | 1553 | ja | Züriacherstrasse 8, 8173 Neerach | Nachbar (14 m) |
| Neerach | W2b | W2 | CH107736759655 | 1195 | 1269 | ja | Rüterspüelstrasse 1, 8173 Neerach | Nachbar (27 m) |
| Neerach | K I | K | CH887796367726 | 1689 | 1202 | ja | Binzmühlestrasse 5, 8173 Neerach | Nachbar (20 m) |
| Neerach | K II | K | CH243696777189 | 348 | 845 | nein | Hochfelderstrasse 19.1, 8173 Neerach | Parzelle |
| Neerach | G | IG-HD | CH167796368035 | 412 | 257 | ja | Dielsdorferstrasse 2, 8173 Neerach | Nachbar (24 m) |
| Neerach | Oe | OE | CH473677899682 | 1263 | 3553 | nein | Riedterstrasse 1, 8173 Neerach | Parzelle |
| Neftenbach | W2/25 | W2 | CH644625779210 | 4450 | 1115 | ja | Chlimbergstrasse 2, 8413 Neftenbach | Nachbar (27 m) |
| Neftenbach | W2/30 | W2 | CH459225774662 | 3706 | 1438 | ja | Haltenstrasse 66, 8413 Neftenbach | Nachbar (26 m) |
| Neftenbach | W2/40 | W2 | CH989225467702 | 2532 | 690 | ja | Schulstrasse 90.1, 8413 Neftenbach | Nachbar (5 m) |
| Neftenbach | W3/60 | W3 | CH644625777131 | 719 | 1663 | nein | Zwischenweg 10, 8413 Neftenbach | Parzelle |
| Neftenbach | WG2/45 | WG2 | CH167725469547 | 3614 | 1958 | ja | Tösswiesenstrasse 51, 8413 Neftenbach | Nachbar (27 m) |
| Neftenbach | K | K | CH374677742559 | 4361 | 814 | ja | Ringstrasse 11, 8412 Riet (Neftenbach) | Nachbar (11 m) |
| Neftenbach | G4 | IG-HD | CH774677962551 | 3864 | 957 | ja | Tössallmendstrasse 1c, 8413 Neftenbach | Nachbar (9 m) |
| Neftenbach | I5 | IG-HD | CH927780254607 | 3242 | 2728 | ja | Allmendstrasse 27.2, 8413 Neftenbach | Nachbar (3 m) |
| Neftenbach | Oe | OE | CH888625467704 | 4365 | 51503 | nein | Schulstrasse 25, 8413 Neftenbach | Parzelle |
| Niederglatt | W2/30 | W2 | CH627777934629 | 501 | 1574 | ja | Gotthelfstrasse 27, 8172 Niederglatt ZH | Nachbar (14 m) |
| Niederglatt | W2/45 | W2 | CH957693774603 | 119 | 844 | nein | Gerstmattstrasse 1, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | W3/60 | W3 | CH839377467743 | 297 | 3397 | ja | Gärtlistrasse 8, 8172 Niederglatt ZH | Nachbar (62 m) |
| Niederglatt | WG2/45 | WG2 | CH758093774660 | 1579 | 4440 | nein | Sonnenbergstrasse 25, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | WG3/60 | WG3 | CH967793467556 | 662 | 1035 | ja | Bahnhofstrasse 1.1, 8172 Niederglatt ZH | Nachbar (25 m) |
| Niederglatt | K | K | CH827779934640 | 1348 | 843 | nein | Madweg 11, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | QUEZ | Q | CH199377884688 | 847 | 3051 | nein | Im Guet 16, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | G3 | IG-eHD | CH399377804644 | 1606 | 3858 | ja | Brunnenwiesenstrasse 16, 8172 Niederglatt ZH | Nachbar (84 m) |
| Niederglatt | G4 | IG-eHD | CH814680937745 | 1455 | 805 | ja | Mülibodenstrasse 1, 8172 Niederglatt ZH | Nachbar (6 m) |
| Niederglatt | IA10 | IG-eHD | CH757793774644 | 1632 | 4080 | nein | Südstrasse 18, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | IB10 | IG-eHD | CH214680937755 | 1556 | 32542 | nein | Seeblerstrasse 15, 8172 Niederglatt ZH | Parzelle |
| Niederglatt | OeB | OE | CH188793467788 | 313 | 1158 | nein | Kaiserstuhlstrasse 45, 8172 Niederglatt ZH | Parzelle |
| Niederhasli | W2 | W2 | CH474277893974 | 906 | 1886 | ja | Birchstrasse 3, 8156 Oberhasli | Nachbar (30 m) |
| Niederhasli | WE2 | W2 | CH889839427751 | 851 | 1422 | ja | Beezenbuckstrasse 11, 8156 Oberhasli | Nachbar (14 m) |
| Niederhasli | W3 | W3 | CH633977429610 | 3513 | 713 | ja | Langackerweg 4z, 8155 Niederhasli | Nachbar (16 m) |
| Niederhasli | WG2 | WG2 | CH667739427871 | 2985 | 549 | nein | Gewerbestrasse 13, 8155 Niederhasli | Parzelle |
| Niederhasli | WG3 | WG3 | CH274277903942 | 3302 | 2149 | ja | Heiselstrasse 161t, 8155 Niederhasli | Nachbar (161 m) |
| Niederhasli | WG4 | WG4 | CH207742823903 | 269 | 3098 | nein | Industriestrasse 20, 8155 Niederhasli | Parzelle |
| Niederhasli | K2 | K | CH233977428263 | 970 | 2623 | ja | Watterstrasse 5t, 8156 Oberhasli | Nachbar (17 m) |
| Niederhasli | K3 | K | CH107742893916 | 1167 | 395 | ja | Dorfstrasse 16, 8155 Niederhasli | Nachbar (17 m) |
| Niederhasli | Z | Z | CH244239778241 | 3149 | 1387 | ja | Stationsstrasse 2c, 8155 Niederhasli | Nachbar (17 m) |
| Niederhasli | QEZ | Q | CH388239427771 | 277 | 4452 | nein | Langackerweg 29, 8155 Niederhasli | Parzelle |
| Niederhasli | GA6 | IG-HD | CH233977429253 | 2537 | 852 | ja | Sandrainstrasse 24, 8156 Oberhasli | Nachbar (20 m) |
| Niederhasli | I7 | IG-HD | CH527781394296 | 198 | 4869 | nein | Gewerbestrasse 16, 8155 Niederhasli | Parzelle |
| Niederhasli | GB6 | IG-eHD | CH957139774246 | 1686 | 2243 | ja | Rütisbergstrasse 5a, 8156 Oberhasli | Nachbar (11 m) |
| Niederhasli | IT7 | IG-eHD | CH393977814248 | 177 | 5534 | nein | Frevligstrasse 22s, 8155 Niederhasli | Parzelle |
| Niederhasli | Oe | OE | CH544239777543 | 2120 | 644 | nein | Seefeldstrasse 14, 8155 Niederhasli | Parzelle |
| Nürensdorf | W1 | W1 | CH272877771595 | 700 | 565 | ja | Im Schuelacher 6.1, 8309 Nürensdorf | Nachbar (9 m) |
| Nürensdorf | W2 | W2 | CH607728901590 | 3072 | 532 | ja | Tobelwiesstrasse 29, 8309 Nürensdorf | Nachbar (26 m) |
| Nürensdorf | W3 | W3 | CH572877881557 | 38 | 693 | ja | Weiherstrasse 4, 8309 Nürensdorf | Nachbar (24 m) |
| Nürensdorf | W4 | W4 | CH812889157705 | 75 | 1223 | ja | Schmittenackerstrasse 6, 8309 Nürensdorf | Nachbar (35 m) |
| Nürensdorf | WG2 | WG2 | CH858215772813 | 1897 | 1281 | ja | Alte Winterthurerstrasse 13, 8309 Nürensdorf | Nachbar (30 m) |
| Nürensdorf | K | K | CH931577287636 | 2961 | 1237 | ja | Alte Bühlhofstrasse 11, 8309 Nürensdorf | Nachbar (23 m) |
| Nürensdorf | I | IG-HD | CH712890157730 | 2867 | 3383 | nein | Alte Winterthurerstrasse 9, 8309 Nürensdorf | Parzelle |
| Nürensdorf | ÖBA | OE | CH191577822896 | 2921 | 3782 | ja | Hatzenbühlstrasse 25, 8309 Nürensdorf | Nachbar (67 m) |
| Oberembrach | W 1.2 | W1 | CH907725736318 | 1191 | 827 | nein | Obere Rebbergstrasse 4, 8425 Oberembrach | Parzelle |
| Oberembrach | W 1.7 | W2 | CH957563772530 | 918 | 764 | nein | Im Higgi 7, 8425 Oberembrach | Parzelle |
| Oberembrach | W 2.4 | W3 | CH296377882512 | 1416 | 2626 | ja | Hinterhagstrasse 2.1, 8425 Oberembrach | Nachbar (87 m) |
| Oberembrach | KA | K | CH772577736367 | 1386 | 2061 | ja | Püntenhofstrasse 12, 8425 Oberembrach | Nachbar (18 m) |
| Oberembrach | OeB | OE | CH612572637766 | 92 | 19204 | nein | Püntenhofstrasse 6, 8425 Oberembrach | Parzelle |
| Oberengstringen | W Stalden | W1 | CH267789637189 | 976 | 744 | ja | Staldenweg 7, 8102 Oberengstringen | Nachbar (8 m) |
| Oberengstringen | W/1.7 | W1 | CH476377778975 | 2418 | 3963 | nein | Goldschmiedstrasse 12, 8102 Oberengstringen | Parzelle |
| Oberengstringen | W/1.1 | W2 | CH638977637078 | 1780 | 2616 | ja | Brunnhaldenstrasse 10, 8102 Oberengstringen | Nachbar (32 m) |
| Oberengstringen | W/1.3 | W2 | CH367789637452 | 2682 | 1454 | nein | Eggstrasse 14, 8102 Oberengstringen | Parzelle |
| Oberengstringen | W/1.7 | W2 | CH687589637733 | 2586 | 753 | nein | Rebbergstrasse 52, 8102 Oberengstringen | Parzelle |
| Oberengstringen | W/1.9 | W2 | CH376377708933 | 1348 | 2165 | nein | Rebbergstrasse 20, 8102 Oberengstringen | Parzelle |
| Oberengstringen | W/2.3 | W3 | CH787189637710 | 1804 | 2333 | ja | Glärnischstrasse 9, 8102 Oberengstringen | Nachbar (14 m) |
| Oberengstringen | W/2.5 | W3 | CH876377728951 | 1814 | 661 | ja | Märzenbühlstrasse 5, 8102 Oberengstringen | Nachbar (15 m) |
| Oberengstringen | W/2.8 | W4 | CH607763798925 | 1453 | 1123 | nein | Zürcherstrasse 69, 8102 Oberengstringen | Parzelle |
| Oberengstringen | WG/3.0 | WG3 | CH467789637517 | 2508 | 1497 | nein | Fabrikstrasse 4, 8102 Oberengstringen | Parzelle |
| Oberengstringen | K | K | CH787389637753 | 2468 | 792 | ja | Talstrasse 1, 8102 Oberengstringen | Nachbar (35 m) |
| Oberengstringen | Z | Z | CH607763758937 | 2613 | 2183 | nein | Goldschmiedstrasse 21, 8102 Oberengstringen | Parzelle |
| Oberengstringen | Q | Q | CH938977637568 | 1997 | 535 | nein | Dorfstrasse 12, 8102 Oberengstringen | Parzelle |
| Oberengstringen | G/5.0 | IG-HD | CH427775896313 | 2597 | 917 | ja | Ebriststrasse 5, 8102 Oberengstringen | Nachbar (63 m) |
| Oberengstringen | öB | OE | CH746389777921 | 1457 | 643 | nein | Lanzrainstrasse 14, 8102 Oberengstringen | Parzelle |
| Oberglatt | W2/30 | W2 | CH138977267068 | 656 | 645 | nein | Chrummwisstrasse 28, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | W2/35 | W2 | CH688989267757 | 791 | 3646 | ja | Chrummwisstrasse 43, 8154 Oberglatt ZH | Nachbar (197 m) |
| Oberglatt | W2/40 | W2 | CH872677748974 | 803 | 1787 | ja | Reckholderenstrasse 206, 8154 Oberglatt ZH | Nachbar (170 m) |
| Oberglatt | W3/50 | W3 | CH842689777322 | 64 | 1266 | nein | Leeweg 6, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | WG2/48 | WG2 | CH457989772651 | 1443 | 500 | nein | Alte Stationsstrasse 13, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | WG3/60 | WG3 | CH938977267879 | 137 | 878 | ja | Reckenwinkel 5, 8154 Oberglatt ZH | Nachbar (25 m) |
| Oberglatt | K2/20 | K | CH688289267752 | 1719 | 1495 | ja | Schmiedestrasse 6, 8154 Oberglatt ZH | Nachbar (17 m) |
| Oberglatt | K2/28 | K | CH972677708952 | 580 | 400 | nein | Gartenstrasse 3, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | Z4/90 | Z | CH212672897797 | 358 | 1052 | ja | Bahnhofstrasse 59, 8154 Oberglatt ZH | Nachbar (9 m) |
| Oberglatt | G4 | IG-HD | CH157789772613 | 249 | 2911 | nein | Kaiserstuhlstrasse 2, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | G5 | IG-HD | CH907726788965 | 181 | 2961 | nein | Eichweg 4, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | I6 | IG-HD | CH667789268352 | 1898 | 1563 | ja | Wehntalerstrasse 9, 8154 Oberglatt ZH | Nachbar (33 m) |
| Oberglatt | I8 | IG-HD | CH387689267725 | 21 | 2877 | nein | Aspstrasse 6, 8154 Oberglatt ZH | Parzelle |
| Oberglatt | Oe | OE | CH238977268123 | 486 | 2599 | ja | Hofstetterstrasse 9.2, 8154 Oberglatt ZH | Nachbar (52 m) |
| Oberrieden | W2 25 | W2 | CH407752700908 | 2438 | 1199 | ja | Hintere Bergstrasse 28, 8942 Oberrieden | Nachbar (17 m) |
| Oberrieden | W2 35 | W2 | CH957209775285 | 2886 | 859 | ja | Alte Landstrasse 49, 8942 Oberrieden | Nachbar (28 m) |
| Oberrieden | W3 55 | W3 | CH687809527726 | 2658 | 1263 | nein | Schäppi-Naef-Strasse 7, 8942 Oberrieden | Parzelle |
| Oberrieden | WG2 30 | WG2 | CH745209777968 | 3431 | 1082 | nein | Freihofstrasse 7, 8942 Oberrieden | Parzelle |
| Oberrieden | WG3 50 | WG3 | CH727772095292 | 2892 | 1349 | nein | Alte Landstrasse 53b, 8942 Oberrieden | Parzelle |
| Oberrieden | KA | K | CH327789095275 | 3861 | 983 | nein | Dörflistrasse 1, 8942 Oberrieden | Parzelle |
| Oberrieden | KB | K | CH775277800950 | 3669 | 3016 | ja | Säntisstrasse 15, 8942 Oberrieden | Nachbar (44 m) |
| Oberrieden | G3 | IG-HD | CH990977755280 | 3974 | 1054 | nein | Bahnhofstrasse 27, 8942 Oberrieden | Parzelle |
| Oberrieden | G6 | IG-HD | CH327772095234 | 3368 | 1113 | nein | Fachstrasse 21, 8942 Oberrieden | Parzelle |
| Oberrieden | ÖB | OE | CH975277780985 | 3421 | 2284 | nein | Alte Landstrasse 44.1, 8942 Oberrieden | Parzelle |
| Oberweningen | W1.1 | W1 | CH291777733924 | 908 | 1041 | ja | Dorfstrasse 31.2, 8165 Oberweningen | Nachbar (31 m) |
| Oberweningen | W1.3 | W1 | CH991777743974 | 988 | 1002 | ja | Chriesiweg 1, 8165 Oberweningen | Nachbar (24 m) |
| Oberweningen | W1.9 | W2 | CH131777397330 | 891 | 378 | nein | Feldstrasse 3, 8165 Oberweningen | Parzelle |
| Oberweningen | WG1.9 | WG2 | CH727774173963 | 977 | 553 | ja | Hüeblistrasse 8b, 8165 Oberweningen | Nachbar (14 m) |
| Oberweningen | WG2.4 | WG3 | CH487317397702 | 921 | 2182 | ja | Püntstrasse 20, 8165 Oberweningen | Nachbar (20 m) |
| Oberweningen | K | K | CH787817397756 | 375 | 679 | ja | Chlupfwiesstrasse 12, 8165 Oberweningen | Nachbar (29 m) |
| Oberweningen | G | IG-HD | CH191777723961 | 1033 | 6710 | nein | Steinbruggstrasse 21, 8165 Oberweningen | Parzelle |
| Obfelden | W1/26 | W1 | CH571377751615 | 3045 | 860 | ja | Hölibachstrasse 127, 8912 Obfelden | Nachbar (22 m) |
| Obfelden | W2/23 | W2 | CH658716771349 | 3369 | 460 | ja | Rüchligstrasse 35, 8912 Obfelden | Nachbar (8 m) |
| Obfelden | W2E/21 | W2 | CH371377711695 | 4961 | 2104 | ja | Alte Landstrasse 22c.1, 8912 Obfelden | Nachbar (55 m) |
| Obfelden | W3/26 | W3 | CH771377721653 | 2407 | 580 | nein | Bodenackerstrasse 3, 8912 Obfelden | Parzelle |
| Obfelden | WG2/21 | WG2 | CH927784161331 | 4154 | 2177 | ja | Muristrasse 2, 8912 Obfelden | Nachbar (31 m) |
| Obfelden | WG3/26 | WG3 | CH631677138847 | 3500 | 1311 | nein | Dorfstrasse 82, 8912 Obfelden | Parzelle |
| Obfelden | K1/36 | K | CH131677137932 | 1312 | 425 | ja | Brunnenstrasse 7, 8912 Obfelden | Nachbar (31 m) |
| Obfelden | K2/36 | K | CH841316778152 | 3812 | 296 | ja | Chileweg 10.1, 8912 Obfelden | Nachbar (22 m) |
| Obfelden | K3/36 | K | CH667716137082 | 2050 | 750 | nein | Mettmenstetterstrasse 2a.2, 8912 Obfelden | Parzelle |
| Obfelden | G/5.0 | IG-HD | CH607713801660 | 3770 | 2122 | nein | Bachstrasse 28, 8912 Obfelden | Parzelle |
| Obfelden | GE/3.0 | IG-HD | CH827786161347 | 4214 | 6903 | nein | Dorfstrasse 126, 8912 Obfelden | Parzelle |
| Obfelden | Oe | OE | CH227781161305 | 1913 | 1122 | nein | Dorfstrasse 61, 8912 Obfelden | Parzelle |
| Obfelden | Oe | OE | CH687516137764 | 3059 | 1293 | ja | Alte Landstrasse 41, 8912 Obfelden | Nachbar (89 m) |
| Oetwil am See | W2a | W2 | CH141399777534 | 925 | 469 | ja | Weidholzweg 2, 8618 Oetwil am See | Nachbar (13 m) |
| Oetwil am See | W2b | W2 | CH127774991347 | 2202 | 45256 | nein | Gossauerstrasse 15, 8618 Oetwil am See | Parzelle |
| Oetwil am See | W2c | W2 | CH187999137758 | 1658 | 377 | ja | Vogelsangstrasse 19a, 8618 Oetwil am See | Nachbar (26 m) |
| Oetwil am See | W3 | W3 | CH557699771321 | 617 | 1727 | nein | Schützenhausstrasse 1, 8618 Oetwil am See | Parzelle |
| Oetwil am See | WG | WG2 | CH867799138726 | 948 | 846 | nein | Eichbüelstrasse 30, 8618 Oetwil am See | Parzelle |
| Oetwil am See | K1 | K | CH907713809969 | 2851 | 526 | nein | Esslingerstrasse 8, 8618 Oetwil am See | Parzelle |
| Oetwil am See | K2 | K | CH339977138941 | 2668 | 425 | ja | Willikon 41, 8618 Oetwil am See | Nachbar (11 m) |
| Oetwil am See | Z | Z | CH899977801336 | 2860 | 334 | ja | Esslingerstrasse 11, 8618 Oetwil am See | Nachbar (17 m) |
| Oetwil am See | G1 | IG | CH611384997777 | 1945 | 1300 | nein | Willikon 46, 8618 Oetwil am See | Parzelle |
| Oetwil am See | G2 | IG | CH399977771321 | 565 | 2456 | nein | Schwarzbächlistrasse 1, 8618 Oetwil am See | Parzelle |
| Oetwil am See | I | IG-HD | CH527788991376 | 913 | 3000 | ja | Industriestrasse 9, 8618 Oetwil am See | Nachbar (58 m) |
| Oetwil am See | Oe | OE | CH839977138173 | 2990 | 2200 | nein | Schlösslistrasse 12, 8618 Oetwil am See | Parzelle |
| Oetwil an der Limmat | W1.2a | W1 | CH257640775332 | 1328 | 800 | ja | Erlenstrasse 13b, 8955 Oetwil an der Limmat | Nachbar (9 m) |
| Oetwil an der Limmat | W1.2b | W2 | CH875377744073 | 201 | 2108 | ja | Rainstrasse 7, 8955 Oetwil an der Limmat | Nachbar (5 m) |
| Oetwil an der Limmat | W1.2c | W2 | CH807753744014 | 876 | 1489 | ja | Lettenstrasse 5.1, 8955 Oetwil an der Limmat | Nachbar (23 m) |
| Oetwil an der Limmat | W1.6a | W2 | CH434077537737 | 138 | 1096 | ja | Alte Landstrasse 25, 8955 Oetwil an der Limmat | Nachbar (18 m) |
| Oetwil an der Limmat | W1.6b | W2 | CH757340775340 | 1401 | 1116 | ja | Haldenstrasse 2.1, 8955 Oetwil an der Limmat | Nachbar (3 m) |
| Oetwil an der Limmat | W1.8 | W3 | CH827773405352 | 601 | 373 | ja | Haldenstrasse 19, 8955 Oetwil an der Limmat | Nachbar (39 m) |
| Oetwil an der Limmat | W2.8 | W3 | CH845340777028 | 925 | 1467 | ja | Bohnäckerstrasse 9, 8955 Oetwil an der Limmat | Nachbar (40 m) |
| Oetwil an der Limmat | K | K | CH294077795350 | 976 | 489 | ja | Alte Landstrasse 13.1, 8955 Oetwil an der Limmat | Nachbar (24 m) |
| Oetwil an der Limmat | öB | OE | CH575377744078 | 78 | 11326 | nein | Schulhausstrasse 18, 8955 Oetwil an der Limmat | Parzelle |
| Opfikon | W2D | W2 | CH158926773751 | 4217 | 847 | ja | Kirchensteig 20.1, 8152 Glattbrugg | Nachbar (19 m) |
| Opfikon | W2L | W2 | CH532677377246 | 7662 | 2567 | ja | Zibertstrasse 8, 8152 Opfikon | Nachbar (14 m) |
| Opfikon | W Glp | W3 | CH958526773781 | 8177 | 3813 | nein | Farman-Strasse 52, 8152 Glattpark (Opfikon) | Parzelle |
| Opfikon | W3 | W3 | CH707737812688 | 5622 | 921 | nein | Erlenwiesenstrasse 15, 8152 Glattbrugg | Parzelle |
| Opfikon | W4 | W4 | CH673777712614 | 7227 | 539 | ja | Wallisellerstrasse 178, 8152 Opfikon | Nachbar (45 m) |
| Opfikon | WG3 | WG3 | CH332677377019 | 8960 | 3212 | ja | Wallisellerstrasse 114, 8152 Opfikon | Nachbar (23 m) |
| Opfikon | WG4 GlP | WG4 | CH113785267703 | 8201 | 2846 | ja | Boulevard Lilienthal 48, 8152 Glattpark (Opfikon) | Nachbar (25 m) |
| Opfikon | WG4D | WG4 | CH943726778255 | 8117 | 976 | ja | Stinson-Strasse 4, 8152 Glattpark (Opfikon) | Nachbar (114 m) |
| Opfikon | WG4L | WG4 | CH188126377707 | 4416 | 1228 | nein | Rohrstrasse 23, 8152 Glattbrugg | Parzelle |
| Opfikon | WG5 GlP | WG5+ | CH388526377725 | 8594 | 3975 | nein | Fernsehstrasse 11, 8052 Zürich | Parzelle |
| Opfikon | K1 | K | CH373777882665 | 7380 | 737 | ja | Obere Wallisellerstrasse 8.4, 8152 Opfikon | Nachbar (34 m) |
| Opfikon | K2 | K | CH943726778057 | 8937 | 1520 | ja | Glattwiesenstrasse 16, 8152 Glattbrugg | Nachbar (23 m) |
| Opfikon | Z4 | Z | CH487526377767 | 3786 | 730 | nein | Rosenstrasse 1, 8152 Glattbrugg | Parzelle |
| Opfikon | Z5 | Z | CH173777892633 | 5711 | 1004 | nein | Schaffhauserstrasse 116, 8152 Glattbrugg | Parzelle |
| Opfikon | Z6 | Z | CH907737832614 | 3361 | 826 | nein | Schueppwiesenstrasse 6, 8152 Glattbrugg | Parzelle |
| Opfikon | ZA | Z | CH267726377452 | 8725 | 1300 | ja | Thurgauerstrasse 101b, 8152 Glattpark (Opfikon) | Nachbar (49 m) |
| Opfikon | ZBG | Z | CH667726379787 | 8928 | 3799 | nein | Schaffhauserstrasse 49, 8152 Glattbrugg | Parzelle |
| Opfikon | I Glp | IG | CH692677973760 | 8639 | 317 | ja | Hagenholzstrasse 121, 8152 Glattpark (Opfikon) | Nachbar (16 m) |
| Opfikon | GA1 | IG-HD | CH557926773788 | 8963 | 10723 | nein | Balz-Zimmermann-Strasse 4.5, 8152 Glattbrugg | Parzelle |
| Opfikon | GA2 | IG-HD | CH173777982606 | 8780 | 3665 | ja | Flughofstrasse 50, 8152 Glattbrugg | Nachbar (17 m) |
| Opfikon | I F | IG-eHD | CH907737972669 | 8645 | 4170 | ja | Rohrholzstrasse 53, 8152 Glattbrugg | Nachbar (32 m) |
| Opfikon | OeB | OE | CH758526773752 | 8189 | 2488 | nein | Rietwiesenstrasse 2.1, 8152 Glattpark (Opfikon) | Parzelle |
| Otelfingen | W1 | W1 | CH557857771651 | 1701 | 775 | nein | Breitlenstrasse 30, 8112 Otelfingen | Parzelle |
| Otelfingen | W2A | W2 | CH807716815718 | 2109 | 727 | ja | Rebbergstrasse 41, 8112 Otelfingen | Nachbar (23 m) |
| Otelfingen | W2B | W2 | CH941657778945 | 1758 | 523 | nein | Katzenbachstrasse 4, 8112 Otelfingen | Parzelle |
| Otelfingen | W2C | W2 | CH307716725721 | 1118 | 428 | nein | Lährenbühlstrasse 20c, 8112 Otelfingen | Parzelle |
| Otelfingen | W3 | W3 | CH741657778124 | 2099 | 3806 | ja | Im Brühl 2, 8112 Otelfingen | Nachbar (87 m) |
| Otelfingen | WG2 | WG2 | CH307716735718 | 1173 | 744 | ja | Riedstrasse 4, 8112 Otelfingen | Nachbar (18 m) |
| Otelfingen | WG3 | WG3 | CH695777771680 | 1906 | 1022 | ja | Bahnhofstrasse 55, 8112 Otelfingen | Nachbar (24 m) |
| Otelfingen | K I | K | CH611679577770 | 14 | 816 | ja | Pfarrhausweg 5, 8112 Otelfingen | Nachbar (15 m) |
| Otelfingen | K II | K | CH587157167722 | 1018 | 652 | ja | Friedhofweg 9, 8112 Otelfingen | Nachbar (20 m) |
| Otelfingen | G | IG-HD | CH667757167389 | 909 | 6287 | nein | Industriestrasse 60, 8112 Otelfingen | Nachbar (54 m) |
| Otelfingen | I | IG-HD | CH711680577727 | 1888 | 2130 | ja | Dammstrasse 1, 8112 Otelfingen | Nachbar (17 m) |
| Otelfingen | Ö | OE | CH507716725750 | 2141 | 4365 | nein | Steinackerstrasse 5, 8112 Otelfingen | Parzelle |
| Pfäffikon | W1.25 | W2 | CH648355777123 | 9516 | 934 | ja | Bodenackerstrasse 17, 8330 Pfäffikon ZH | Nachbar (38 m) |
| Pfäffikon | W1.45 | W2 | CH295577768312 | 8904 | 375 | ja | Feldstrasse 21, 8330 Pfäffikon ZH | Nachbar (16 m) |
| Pfäffikon | W1.7 | W2 | CH278377885589 | 11692 | 1214 | ja | Gartenstrasse 2.1, 8330 Pfäffikon ZH | Nachbar (13 m) |
| Pfäffikon | W2.2 | W2 | CH578377815508 | 7708 | 889 | ja | Rainstrasse 1, 8330 Pfäffikon ZH | Nachbar (14 m) |
| Pfäffikon | W2.7 | W3 | CH187855837777 | 12315 | 2639 | ja | Rigistrasse 7, 8330 Pfäffikon ZH | Nachbar (17 m) |
| Pfäffikon | K | K | CH918378557717 | 12304 | 804 | ja | Hochstrasse 32, 8330 Pfäffikon ZH | Nachbar (60 m) |
| Pfäffikon | Z3.5 | Z | CH995577928317 | 11315 | 1286 | ja | Turmstrasse 7, 8330 Pfäffikon ZH | Nachbar (23 m) |
| Pfäffikon | Z4.0 | Z | CH948355779294 | 11294 | 958 | ja | Tunnelstrasse 7, 8330 Pfäffikon ZH | Nachbar (35 m) |
| Pfäffikon | IG I | IG-HD | CH807783915566 | 9738 | 2094 | nein | Witzbergstrasse 25, 8330 Pfäffikon ZH | Parzelle |
| Pfäffikon | IG II | IG-HD | CH878377915570 | 10089 | 321 | ja | Witzbergstrasse 26.1, 8330 Pfäffikon ZH | Nachbar (26 m) |
| Pfäffikon | Oe | OE | CH535577830862 | 12348 | 7493 | nein | Mettlenstrasse 7, 8330 Pfäffikon ZH | Parzelle |
| Rafz | W1 | W1 | CH307745751287 | 6824 | 1116 | ja | Peterwise 9, 8197 Rafz | Nachbar (16 m) |
| Rafz | W2A | W2 | CH527771124570 | 5914 | 447 | ja | Strässler 5, 8197 Rafz | Nachbar (17 m) |
| Rafz | W2B | W2 | CH331277457379 | 6079 | 715 | ja | Oberdorf 4.2, 8197 Rafz | Nachbar (26 m) |
| Rafz | W3 | W3 | CH467712457585 | 6040 | 619 | ja | Hauffäld 24, 8197 Rafz | Nachbar (21 m) |
| Rafz | WG2A | WG2 | CH891277834516 | 6992 | 3470 | nein | Chilegass 8, 8197 Rafz | Parzelle |
| Rafz | WG2B | WG2 | CH431277458830 | 6296 | 1184 | ja | Lachewäg 22, 8197 Rafz | Nachbar (26 m) |
| Rafz | WG3 | WG3 | CH187512457777 | 6380 | 282 | nein | Bahnhofstrasse 30, 8197 Rafz | Parzelle |
| Rafz | K | K | CH467712459961 | 7326 | 735 | ja | Stadthof 2, 8197 Rafz | Nachbar (12 m) |
| Rafz | IG1 | IG-HD | CH827778124502 | 6478 | 1492 | ja | Tannewäg 28, 8197 Rafz | Nachbar (23 m) |
| Rafz | IG2 | IG-HD | CH944512779945 | 7248 | 4404 | nein | Industriestrasse 14.1, 8197 Rafz | Parzelle |
| Rafz | öB | OE | CH327799124580 | 7296 | 3769 | nein | Landstrasse 94, 8197 Rafz | Parzelle |
| Rheinau | W1/20 | W1 | CH727776451285 | 925 | 600 | ja | Alter Schulweg 23a, 8462 Rheinau | Nachbar (27 m) |
| Rheinau | W1/25 | W1 | CH957245771292 | 765 | 1035 | ja | Volkenbachweg 2, 8462 Rheinau | Nachbar (45 m) |
| Rheinau | W2/30 | W2 | CH727770451242 | 497 | 756 | ja | Rafzerstrasse 7, 8462 Rheinau | Nachbar (11 m) |
| Rheinau | W2/35 | W2 | CH934577127551 | 880 | 636 | nein | Salmenweg 5, 8462 Rheinau | Parzelle |
| Rheinau | WG2/35 | WG2 | CH811272457715 | 749 | 1695 | nein | Alberstrasse 13, 8462 Rheinau | Parzelle |
| Rheinau | K1 | K | CH971277784562 | 267 | 14515 | nein | Klosterplatz 1, 8462 Rheinau | Parzelle |
| Rheinau | K2 | K | CH567745127547 | 909 | 422 | ja | Austrasse 10, 8462 Rheinau | Nachbar (9 m) |
| Rheinau | K3 | K | CH711271457758 | 613 | 640 | nein | Poststrasse 50a, 8462 Rheinau | Parzelle |
| Rheinau | öB | OE | CH941245777878 | 965 | 2750 | nein | Schulstrasse 13, 8462 Rheinau | Parzelle |
| Richterswil | W2/30 | W2 | CH875177708693 | 6782 | 1129 | ja | Hirzlistrasse 12, 8805 Richterswil | Nachbar (28 m) |
| Richterswil | W3/50 | W3 | CH738677519638 | 7983 | 344 | ja | Eselweidweg 2, 8833 Samstagern | Nachbar (12 m) |
| Richterswil | WG2/30 | WG2 | CH215189867754 | 6238 | 1128 | ja | Mittlere Schwandenstrasse 6.1, 8805 Richterswil | Nachbar (6 m) |
| Richterswil | WG3/60 | WG3 | CH650086775181 | 8115 | 2475 | ja | Untermattstrasse 31, 8805 Richterswil | Nachbar (16 m) |
| Richterswil | KA | K | CH407751748625 | 279 | 551 | ja | Farbweg 8.1, 8805 Richterswil | Nachbar (21 m) |
| Richterswil | KB/90 | K | CH257486775162 | 5585 | 1105 | ja | Seestrasse 15a, 8805 Richterswil | Nachbar (39 m) |
| Richterswil | GA/3 | IG-HD | CH238677518327 | 6649 | 279 | ja | Obere Schwandenstrasse 10a, 8833 Samstagern | Nachbar (11 m) |
| Richterswil | GB/4 | IG-HD | CH959186775144 | 8639 | 9535 | nein | Untere Schwandenstrasse 22, 8805 Richterswil | Parzelle |
| Richterswil | I/5 | IG-HD | CH598677995106 | 6104 | 2382 | ja | Tambourstrasse 3, 8833 Samstagern | Nachbar (25 m) |
| Richterswil | OeB | OE | CH475177978651 | 6572 | 2751 | nein | Stationsstrasse 9, 8833 Samstagern | Parzelle |
| Russikon | W1 | W1 | CH387153347772 | 492 | 2043 | ja | Wettsteinstrasse 69, 8332 Russikon | Nachbar (10 m) |
| Russikon | W2 | W2 | CH807734815354 | 1713 | 283 | ja | Stuketenstrasse 2.2, 8332 Rumlikon | Nachbar (14 m) |
| Russikon | W3 | W3 | CH607734755343 | 903 | 1945 | nein | Madetswilerstrasse 9, 8332 Russikon | Parzelle |
| Russikon | WG2 | WG2 | CH113476537784 | 955 | 563 | ja | Bhofstrasse 2a, 8332 Russikon | Nachbar (11 m) |
| Russikon | WG3 | WG3 | CH867753348786 | 1041 | 1264 | ja | Neuwiesenstrasse 3, 8332 Russikon | Nachbar (6 m) |
| Russikon | K1 | K | CH935377340731 | 1936 | 318 | ja | Dorfstrasse 20, 8332 Russikon | Nachbar (6 m) |
| Russikon | K2 | K | CH167753347545 | 1295 | 396 | ja | Poststrasse 8, 8332 Russikon | Nachbar (21 m) |
| Russikon | G | IG-HD | CH795377883406 | 1140 | 817 | nein | Schickmattweg 4, 8332 Russikon | Parzelle |
| Russikon | I | IG-HD | CH187653347705 | 951 | 1592 | ja | Madetswilerstrasse 31, 8332 Russikon | Nachbar (44 m) |
| Russikon | Oe | OE | CH657453773446 | 801 | 1517 | ja | Schulweg 1, 8332 Russikon | Nachbar (46 m) |
| Schlatt (ZH) | W1 | W1 | CH743440777189 | 202 | 1382 | ja | Im Schüracher 9, 8418 Schlatt ZH | Nachbar (30 m) |
| Schlatt (ZH) | W2 | W2 | CH557740773419 | 767 | 814 | nein | Zelglistrasse 2a, 8418 Schlatt ZH | Parzelle |
| Schlatt (ZH) | K l | K | CH527776403449 | 739 | 839 | ja | Schützenhausstrasse 3, 8418 Schlatt ZH | Nachbar (19 m) |
| Schlatt (ZH) | K ll | K | CH273477794096 | 275 | 523 | nein | Elggerstrasse 24a, 8418 Schlatt ZH | Parzelle |
| Schlatt (ZH) | Oe | OE | CH434077347695 | 686 | 954 | nein | In der Säge 14, 8418 Schlatt ZH | Parzelle |
| Stammheim | W1/25 | W1 | CH287598857722 | UH3075 | 762 | ja | Heerenweg 11, 8476 Unterstammheim | Nachbar (12 m) |
| Stammheim | W2a/25 | W2 | CH640014778005 | ST43 | 579 | ja | Oberdorfstrasse 33, 8468 Waltalingen | Nachbar (35 m) |
| Stammheim | W2b/25 | W2 | CH357298778537 | UH3382 | 765 | ja | Müsliweg 34.1, 8476 Unterstammheim | Nachbar (19 m) |
| Stammheim | WG2/28 | WG2 | CH840014777341 | OH3134 | 3924 | ja | Höraaweg 11, 8477 Oberstammheim | Nachbar (28 m) |
| Stammheim | KI | K | CH807700801414 | ST139 | 953 | nein | Nussbommerweg 2, 8477 Oberstammheim | Parzelle |
| Stammheim | KII | K | CH167714007909 | OH4054 | 1403 | ja | Werkhausstrasse 8, 8477 Oberstammheim | Nachbar (17 m) |
| Stammheim | KIII | K | CH787014007728 | OH3255 | 455 | ja | Büelweg 11, 8477 Oberstammheim | Nachbar (32 m) |
| Stammheim | KW | K | CH258714770022 | OH4351 | 807 | nein | Dorfstrasse 15, 8525 Wilen b. Neunforn | Parzelle |
| Stammheim | G | IG-HD | CH557598778582 | UH3969 | 2877 | ja | Waltalingerstrasse 4.4, 8476 Unterstammheim | Nachbar (112 m) |
| Stammheim | öBA | OE | CH587314007715 | OH4062 | 3200 | nein | Rietweg 20.1, 8477 Oberstammheim | Parzelle |
| Uitikon | W2a | W2 | CH292677714869 | 568 | 804 | nein | Bergstrasse 8, 8142 Uitikon Waldegg | Parzelle |
| Uitikon | W2b | W2 | CH944826777754 | 3168 | 955 | ja | Lättenstrasse 37, 8142 Uitikon Waldegg | Nachbar (38 m) |
| Uitikon | W2c | W2 | CH427788264803 | 3295 | 2502 | ja | Wängimattweg 11, 8142 Uitikon Waldegg | Nachbar (8 m) |
| Uitikon | WG2 | WG2 | CH392677764820 | 2864 | 730 | nein | Birmensdorferstrasse 67, 8142 Uitikon Waldegg | Parzelle |
| Uitikon | WG3 | WG3 | CH267726487518 | 3440 | 3143 | ja | Leuengasse 5, 8142 Uitikon Waldegg | Nachbar (52 m) |
| Uitikon | KI | K | CH188726487706 | 2811 | 688 | ja | Zürcherstrasse 50, 8142 Uitikon Waldegg | Nachbar (18 m) |
| Uitikon | KII | K | CH527773264807 | 2800 | 1793 | nein | Ringlikerstrasse 81, 8142 Uitikon Waldegg | Parzelle |
| Uitikon | KIII | K | CH632677488167 | 193 | 773 | nein | Zürcherstrasse 53, 8142 Uitikon Waldegg | Parzelle |
| Uitikon | KIV | K | CH992677784804 | 3157 | 1931 | nein | Rietwisstrasse 2, 8142 Uitikon Waldegg | Parzelle |
| Uitikon | Oe | OE | CH914877267788 | 3340 | 2997 | nein | Suracherstrasse 5a, 8142 Uitikon Waldegg | Parzelle |
| Volketswil | W1/30 | W1 | CH250467771129 | 7156 | 1041 | ja | Tomenrain 1, 8605 Gutenswil | Nachbar (27 m) |
| Volketswil | W2/30 | W2 | CH980467117768 | 7133 | 970 | ja | Im Chalchofen 3, 8604 Volketswil | Nachbar (24 m) |
| Volketswil | W2/35 | W2 | CH536777119165 | 5885 | 1405 | ja | Hinterbergstrasse 97, 8604 Volketswil | Nachbar (9 m) |
| Volketswil | W2/45 | W2 | CH971177736782 | 2602 | 1438 | nein | Grindelstrasse 7, 8604 Volketswil | Parzelle |
| Volketswil | W3/55 | W3 | CH888767117792 | 3555 | 3045 | nein | Rütiwisstrasse 4, 8604 Volketswil | Parzelle |
| Volketswil | WG2/45 | WG2 | CH211105677707 | 7532 | 1152 | ja | Schwerzenbachstrasse 1, 8604 Volketswil | Nachbar (40 m) |
| Volketswil | WG3/55 | WG2 | CH467767119362 | 6187 | 827 | ja | Vivianstrasse 2.1, 8604 Volketswil | Nachbar (15 m) |
| Volketswil | KI | K | CH859967771173 | 8298 | 829 | ja | Unterdorfstrasse 13c, 8605 Gutenswil | Nachbar (2 m) |
| Volketswil | KII | K | CH436777119003 | 5771 | 1197 | nein | Austrasse 28b, 8604 Volketswil | Parzelle |
| Volketswil | Z | Z | CH196777931134 | 6139 | 3381 | nein | Lindenstrasse 1, 8604 Volketswil | Parzelle |
| Volketswil | QI | Q | CH336777117552 | 3235 | 401 | ja | Glärnischweg 25, 8604 Volketswil | Nachbar (5 m) |
| Volketswil | QII | Q | CH567767117645 | 8407 | 16100 | nein | Eichstrasse 33, 8604 Volketswil | Parzelle |
| Volketswil | QIII | Q | CH789867117723 | 5318 | 1407 | ja | Ifangstrasse 41, 8604 Volketswil | Nachbar (18 m) |
| Volketswil | Ia | IG-eHD | CH558867771184 | 3879 | 1974 | ja | Maiacherstrasse 25, 8604 Volketswil | Nachbar (11 m) |
| Volketswil | Ib | IG-eHD | CH487367117724 | 2807 | 762 | ja | Industriestrasse 31, 8604 Volketswil | Nachbar (60 m) |
| Volketswil | Ic | IG-eHD | CH587467117760 | 3126 | 2070 | ja | Industriestrasse 30, 8604 Volketswil | Nachbar (15 m) |
| Volketswil | Oe | OE | CH296777761151 | 3444 | 3363 | nein | Landenbergstrasse 18, 8604 Volketswil | Parzelle |
| Weiningen (ZH) | W2 30 | W2 | CH134177998662 | 1822 | 690 | nein | Hettlerstrasse 6, 8104 Weiningen ZH | Parzelle |
| Weiningen (ZH) | W2 40 | W2 | CH607799864119 | 2095 | 591 | ja | Bodengässli 7, 8104 Weiningen ZH | Nachbar (15 m) |
| Weiningen (ZH) | W3 60 | W3 | CH127781419972 | 3384 | 1610 | ja | Fahrweidstrasse 3.1, 8951 Fahrweid | Nachbar (30 m) |
| Weiningen (ZH) | K | K | CH449941777671 | 1587 | 642 | ja | Schlüechtistrasse 8, 8104 Weiningen ZH | Nachbar (39 m) |
| Weiningen (ZH) | Z 80 | Z | CH779977804110 | 1989 | 1628 | nein | Brunaustrasse 192, 8951 Fahrweid | Parzelle |
| Weiningen (ZH) | G I 4.0 | IG-HD | CH579977804178 | 1892 | 539 | nein | Niederholzstrasse 21, 8951 Fahrweid | Parzelle |
| Weiningen (ZH) | G II 4.5 | IG-HD | CH987241997745 | 3304 | 10795 | nein | Im Gewerbepark 1, 8104 Weiningen ZH | Parzelle |
| Weiningen (ZH) | Oe | OE | CH949941777695 | 2990 | 4888 | ja | Schlüechtistrasse 10c, 8104 Weiningen ZH | Nachbar (73 m) |
| Weisslingen | W 1.4 | W1 | CH707786843121 | 306 | 800 | ja | Büelweg 2, 8484 Weisslingen | Nachbar (11 m) |
| Weisslingen | W 1.7 | W2 | CH748631778117 | 537 | 1808 | ja | Steinacher 59, 8484 Weisslingen | Nachbar (20 m) |
| Weisslingen | W 2.0 | W3 | CH493177718622 | 502 | 656 | ja | Weiherweg 2.1, 8484 Weisslingen | Nachbar (17 m) |
| Weisslingen | WG 2.5 | WG2 | CH133177868581 | 2485 | 510 | nein | Hintergasse 38, 8484 Weisslingen | Parzelle |
| Weisslingen | K | K | CH518682317711 | 2678 | 1179 | nein | Strehlgasse 4, 8484 Weisslingen | Parzelle |
| Weisslingen | Z 2.5 | Z | CH493177868674 | 2775 | 805 | ja | Dettenriederstrasse 16a.1, 8484 Weisslingen | Nachbar (30 m) |
| Weisslingen | Z 4.0 | Z | CH727789318633 | 1920 | 650 | ja | Dorfstrasse 1.1, 8484 Weisslingen | Nachbar (17 m) |
| Weisslingen | Q | Q | CH248631777202 | 645 | 990 | nein | Leisibüel 42, 8484 Weisslingen | Parzelle |
| Weisslingen | Oe | OE | CH227783318663 | 1823 | 3914 | ja | Dettenriederstrasse 60, 8484 Weisslingen | Nachbar (39 m) |
| Wiesendangen | W1/1.3 | W1 | CH607727876657 | WD1859 | 977 | ja | Irchelstrasse 11.1, 8542 Wiesendangen | Nachbar (16 m) |
| Wiesendangen | W1/1.5 | W1 | CH216587567775 | BE1644 | 823 | ja | Im Wagenstoss 19.1, 8543 Kefikon ZH | Nachbar (16 m) |
| Wiesendangen | W2/1.6 | W2 | CH227786662787 | WD3676 | 390 | ja | Langenstrasse 20, 8542 Wiesendangen | Nachbar (10 m) |
| Wiesendangen | W2/1.9 | W2 | CH827787566560 | BE1620 | 520 | ja | Schlossweg 23, 8543 Kefikon ZH | Nachbar (22 m) |
| Wiesendangen | W2/2.4 | W2 | CH967766277565 | WD2571 | 867 | nein | Lüssweg 20, 8542 Wiesendangen | Parzelle |
| Wiesendangen | W3/2.7 | W3 | CH289266277725 | WD4040 | 3000 | ja | Leingrüeblerstrasse 12, 8542 Wiesendangen | Nachbar (23 m) |
| Wiesendangen | KA | K | CH607727806678 | WD4336 | 1988 | ja | Dorfstrasse 47, 8542 Wiesendangen | Nachbar (8 m) |
| Wiesendangen | KB | K | CH635677657189 | BE1571 | 435 | ja | Zünikon 20.4, 8543 Bertschikon | Nachbar (35 m) |
| Wiesendangen | KC | K | CH595677806583 | BE1891 | 1005 | nein | Stegen 24.2, 8543 Bertschikon | Parzelle |
| Wiesendangen | G/6.0 | IG-HD | CH667766279451 | WD4414 | 3514 | nein | Püntstrasse 35, 8543 Gundetswil | Parzelle |
| Wiesendangen | I/8.0 | IG-HD | CH567766279287 | WD4529 | 8391 | nein | Bahndammstrasse 2, 8542 Wiesendangen | Parzelle |
| Wiesendangen | Oe | OE | CH436677279970 | WD1113 | 1459 | ja | Bahnstrasse 14, 8544 Attikon | Nachbar (33 m) |
| Zell (ZH) | W2/40 | W2 | CH259329775756 | 6130 | 637 | ja | Bolsternstrasse 20a, 8483 Kollbrunn | Nachbar (17 m) |
| Zell (ZH) | W2a/30 | W2 | CH327796295744 | 4727 | 1018 | ja | Ringstrasse 3, 8483 Kollbrunn | Nachbar (15 m) |
| Zell (ZH) | W3/60 | W3 | CH492977825772 | 7125 | 1437 | ja | Bachstrasse 8, 8487 Zell ZH | Nachbar (12 m) |
| Zell (ZH) | WG2/40 | WG2 | CH592977965793 | 6685 | 546 | ja | Töbelistrasse 19, 8483 Kollbrunn | Nachbar (2 m) |
| Zell (ZH) | WG3/60 | WG3 | CH207757922942 | 6326 | 722 | nein | Im Grund 10, 8486 Rikon im Tösstal | Parzelle |
| Zell (ZH) | WG5/100 | WG5+ | CH767729570954 | 6993 | 503 | nein | Bahnhofstrasse 15a, 8483 Kollbrunn | Parzelle |
| Zell (ZH) | K | K | CH332977579151 | 7596 | 666 | nein | Alte Dorfstrasse 5, 8487 Zell ZH | Parzelle |
| Zell (ZH) | Z/70 | Z | CH167729578684 | 6522 | 1706 | nein | Spiegelacker 3, 8486 Rikon im Tösstal | Parzelle |
| Zell (ZH) | ZK/75 | Z | CH959929775744 | 7747 | 594 | ja | Fliederweg 2, 8483 Kollbrunn | Nachbar (19 m) |
| Zell (ZH) | G/4.0 | IG-HD | CH715777297701 | 7644 | 1943 | nein | Tösstalstrasse 112, 8486 Rikon im Tösstal | Parzelle |
| Zell (ZH) | I/6.0 | IG-HD | CH215703297761 | 7928 | 4400 | ja | Weisslingerstrasse 1.1, 8483 Kollbrunn | Nachbar (77 m) |
| Zell (ZH) | öB | OE | CH315790297720 | 5601 | 1058 | nein | Schwendistrasse 18, 8486 Rikon im Tösstal | Parzelle |