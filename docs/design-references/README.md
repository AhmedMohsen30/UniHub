# UniHub design references

The PNGs are the original targets. The local HTML and [CSS](source/style.css) expose the exact measurements, text, icon paths and layouts. Open the HTML directly without a server at the CSS viewport in the [design system](../10-DESIGN-SYSTEM.md). All people, content and values here are illustrative. The demo document comes from [examples/demo.json](../../examples/demo.json). These files are independent of the running app.

| Target | Inspect | Language and theme | Main phases | Pictured state |
|---|---|---|---|---|
| [01 · Student dashboard](01-dashboard.png) | [HTML](source/01-dashboard.html) | Arabic · light | P07, P08, P11, P14 | Greeting, four metrics, tasks, source and target |
| [02 · Final score](02-grades.png) | [HTML](source/02-grades.html) | Arabic · light | P02, P11 | OS course, selected 85%, 55/60 result |
| [03 · Reader and assistant](03-reader.png) | [HTML](source/03-reader.html) | Arabic · dark | P03–P05, P12, P18 | Page 2 highlighted, source and shared conversation |
| [04 · Weekly plan](04-planner.png) | [HTML](source/04-planner.html) | Arabic · light | P11 | 9–15 May 2027, Cairo time, one rest day |
| [05 · Practice](05-practice.png) | [HTML](source/05-practice.html) | Arabic · dark | P09 | Question 3, option B selected, item 2 flagged |
| [06 · Concept map](06-concept-map.png) | [HTML](source/06-concept-map.html) | English · dark | P18 | Circular wait selected, page 2 source drawer |
| [07 · Community](07-community.png) | [HTML](source/07-community.html) | Arabic · light | P13 | One feed with a student PDF attachment and reply |
| [08 · Career](08-career.png) | [HTML](source/08-career.html) | English · light | P15 | Backend path, reported skills and example project |
| [09 · Super Admin](09-admin.png) | [HTML](source/09-admin.html) | English · light | P03, P17 | Resource review before approval and publication |
| [10 · Insights](10-insights.png) | [HTML](source/10-insights.html) | Arabic · light | P08, P10 | Six-term history and separate practice panel |
| [11 · Mobile dashboard](11-mobile-dashboard.png) | [HTML](source/11-mobile-dashboard.html) | Arabic · light | P07, P11, P14 | Compact header, banner, tasks and target |
| [12 · Mobile note](12-mobile-note.png) | [HTML](source/12-mobile-note.html) | Arabic · dark | P05, P12 | Reader context and unconfirmed note preview |

P1.5 uses these as component references across the existing P00/P01 screens. Other phases share components without acquiring the features pictured elsewhere. P19 reviews all twelve. See the phase prompts for exact scope.

## Local artwork and licenses

- [Campus illustration](assets/campus.png) generated for this project. Use the original crop rules in the shared stylesheet and mobile example.
- Manrope Latin variable, Fontsource 6.0.0, [OFL license](assets/LICENSE-manrope.txt).
- IBM Plex Sans Arabic, Fontsource 6.0.1, [OFL license](assets/LICENSE-ibm-plex-sans-arabic.txt).
- Lucide Static 1.98.0 inline SVG icons, [license](assets/LICENSE-lucide-static.txt).

Keep all assets local and preserve license notices. Treat the reference HTML as a measurement aid. Use accessible React controls and real data in the app.
