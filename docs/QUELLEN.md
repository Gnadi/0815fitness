# Quellen der Bilder

Die Automodelle in `src/autos/` sind Renderings aus 3D-Modellen, die andere Menschen gebaut und unter
[Creative Commons Namensnennung 4.0](https://creativecommons.org/licenses/by/4.0/deed.de) veröffentlicht haben. Danke dafür. Für das drehbare Auto auf der
Startseite liegen dieselben elf Modelle als vereinfachte 3D-Formen in `src/start/formen/`. Geändert haben wir: weniger Flächen, Herstellerzeichen entfernt, Dachschild
und Kennzeichen ergänzt, eigene Farben. Die Formen stehen weiter unter CC BY 4.0.

| Modell bei taksi | Original | Von |
| --- | --- | --- |
| Limousine | [Mercedes E Class W212](https://sketchfab.com/models/119c5e10733142b197aa53b86f6aeb04) | better_peter |
| Elektrolimousine | [Generic Electric sedan vector](https://sketchfab.com/models/95f32d0d23bf4db48b1b28843385685f) | Antonis_zks |
| Oberklasse | [Gourami - Luxury Saloon](https://sketchfab.com/models/bf29aca039c447ab913608e3f6818875) | ministephen |
| Großer Kombi | [Generic USA/EU Station wagon](https://sketchfab.com/models/c14f271c9d414b8e8d25e7cec3bb44f5) | anserkon |
| Kleiner Kombi | [Audi A4 B5.5 Avant](https://sketchfab.com/models/2f6aea1435bd4ad093146c019c8e0fb6) | Tomasoo |
| Großer Van | [Dhl delivery van](https://sketchfab.com/models/6f952a34d1f44905af42c803cba2805f) | movartD |
| Kleiner Van | [Citroen PICASSO 3D model](https://sketchfab.com/models/2fbf653e4e6c438b95a290928137cf9d) | ziedjemai83 |
| Großer SUV | [Generic SUV Snow covered wrecked](https://sketchfab.com/models/80fa8ee8cb34490390bccd54659d90b3) | 1d_inc |
| Kleiner SUV | [2011 Dacia (Renault) Duster](https://sketchfab.com/models/30bc2e09de66426bb67be72c95fa2476) | razor24 |
| Kompaktwagen | [Mazda 3 Hatchback vector](https://sketchfab.com/models/4a169a5dec9f4407a47aa9b74f6bf5e4) | Antonis_zks |
| Elektro-Kompaktwagen | [Nissan Leaf 2018](https://sketchfab.com/models/424e21ec6667481eb86a7faf59061843) | yokada000 |

**3D-Fahrt** (`src/demo/fahrt/daten/`, Standbilder daraus in `src/demo/taxi/`): Der Innenraum ist der von „Mercedes E Class W212“ (better_peter), mit schwarzem Leder, ohne
Zeichen am Lenkrad, mit neuem Spiegelglas und Handyhalterung. Auf der Straße fahren und parken vereinfachte Formen von „Mercedes E Class W212“ (better_peter),
„Generic USA/EU Station wagon“ (anserkon), „Mazda 3 Hatchback vector“ und „Generic Electric sedan vector“ (Antonis_zks) und „2011 Dacia (Renault) Duster“ (razor24). Die
Formen stecken in `welt.bin` und stehen dort weiter unter CC BY 4.0. Häuser, Geschäfte, Straßen und Laternen sind selbst gebaut.

**Menschen in der 3D-Fahrt:** Fünf Figuren und ihre Bewegungen aus der [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), MIT-Lizenz
(Text am Ende). Geladen aus den glTF-Fassungen [Figuren](https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb) und
[Bewegungen](https://huggingface.co/datasets/codepawl/rocketbox-motions-glb). Wir haben Knochen, Bilder je Sekunde und Texturen verkleinert.

**Oberflächen, Himmel und Blätter der 3D-Fahrt:** von [Poly Haven](https://polyhaven.com), alle CC0: Asphalt 02, Plastered Wall 04, Cobblestone Pavement, Precast Stone Paving,
Clay Roof Tiles 02, Concrete Pavement, Belfast Sunset (Pure Sky) und Tree Small 02.

**Was wir geändert haben:** Herstellerzeichen und Schriftzüge entfernt, zwei Markengrills durch neutrale Teile ersetzt, Lack, Glas und Felgen neu
angelegt, Scheinwerfer, Dachschild und Kennzeichentafel ergänzt, alles neu beleuchtet. Welche Teile weggefallen sind, steht in `scripts/autos/modelle.json`.

**Spiegelungen auf den Automodellen:** Abendhimmel [Neuer Zollhof](https://polyhaven.com/a/neuer_zollhof) von Poly Haven, CC0.

**Stand:** Lizenz am 25.12.2026 bei jedem Modell auf Sketchfab nachgesehen. Geladen werden die Modelle aus der Sammlung
[Objaverse](https://huggingface.co/datasets/allenai/objaverse).

**Offen vor dem Pilot:** Die Lizenz deckt das 3D-Modell ab. Einige Autos erinnern trotz entfernter Zeichen an echte Fahrzeuge. Ob das die
Designrechte der Hersteller berührt, soll der Anwalt klären. Das gilt auch für den Innenraum des Taxis, der einem echten Auto nachgebaut ist. Laut ihren Autoren frei entworfen sind Oberklasse und Großer SUV.

## MIT-Lizenz der Rocketbox-Figuren

```text
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
