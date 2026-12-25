// The night backdrop, as a drawing 1600 by 900: a lake among hills, under stars. The invite and landing pages use it, and so do
// the pictures links turn into. The sky goes on above the top, for places that show more of it. Quiet on the left and in the
// middle, where words go. Only the hut is a moved group, so a narrow page can leave it out.
let s = 41;
const r = (a: number, b: number) => { s = (s * 16807) % 2147483647; return a + ((s - 1) / 2147483646) * (b - a); };
const n = (x: number) => String(Math.round(x * 10) / 10);
const many = (c: number, f: (i: number) => string) => Array.from({ length: c }, (_, i) => f(i)).join("");
const dot = (x: number, y: number, z: number, o: number) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(z)}" opacity="${Math.round(o * 100) / 100}"/>`;

/** Small stars everywhere, thicker along the band of far ones, and a few big ones. */
const stars = many(120, () => dot(r(0, 1600), r(-150, 470), r(0.7, 1.7), r(0.25, 0.8))) + many(110, () => { const t = r(0, 1); return dot(60 + t * 900 + r(-90, 90), 430 - t * 560 + r(-60, 60), r(0.5, 1.2), r(0.25, 0.7)); });
const bright = [[212, 96], [468, 214], [742, 62], [905, 262], [1088, 118], [1512, 300], [96, 300], [1236, 330]].map(([x, y], i) => { const z = 5 + (i % 3) * 2; return `<path d="M${x} ${y - z}q.6 ${n(z - 0.6)} ${z} ${z} -${n(z - 0.6)} .6 -${z} ${z} -.6 -${n(z - 0.6)} -${z} -${z} ${n(z - 0.6)} -.6 ${z} -${z}Z" opacity="${0.6 + (i % 3) * 0.15}"/>`; }).join("");
/** A pine: its whole shape, and the side the moon lights. */
const tree = (x: number, y: number, h: number) => { const w = h * 0.23; let left = "", right = ""; for (let i = 1; i <= 4; i++) { const at = y - h + (h * 0.94 * i) / 4, out = w * (0.34 + i * 0.165); left = `L${n(x - out * 0.45)} ${n(at - h * 0.045)}L${n(x - out)} ${n(at)}` .split("L").filter(Boolean).reverse().map((p) => `L${p}`).join("") + left; right += `L${n(x + out)} ${n(at)}L${n(x + out * 0.45)} ${n(at - h * 0.045)}`; } return { all: `M${n(x)} ${n(y - h)}${right}L${n(x)} ${n(y)}${left}Z`, lit: `M${n(x)} ${n(y - h)}${right}L${n(x)} ${n(y - h * 0.1)}Z` }; };
const trees = (l: ReturnType<typeof tree>[], dark: string, lit: string) => `<path fill="${dark}" d="${l.map((t) => t.all).join("")}"/><path fill="${lit}" d="${l.map((t) => t.lit).join("")}"/>`;
const shore = trees(Array.from({ length: 58 }, (_, i) => { const x = i * 28 + r(-9, 9), gap = Math.abs(x - 800) / 800; return tree(x, 668 + r(-4, 3), (26 + gap * 34) * r(0.7, 1.25)); }), "#123c52", "#1a4c62");
const near = trees([[-6, 850, 330], [66, 868, 236], [132, 880, 160], [196, 886, 104], [1610, 850, 350], [1536, 872, 220], [1476, 884, 128]].map(([x, y, h]) => tree(x, y, h)), "#061826", "#0b2536");
const grass = many(46, (i) => { const x = i * 35 + r(-14, 14), y = 852 + r(-6, 36), h = r(12, 22); return `M${n(x - 7)} ${n(y)}q-1 -${n(h * 0.5)} -6 -${n(h * 0.8)}M${n(x)} ${n(y)}q0 -${n(h * 0.6)} 1 -${n(h)}M${n(x + 6)} ${n(y)}q1 -${n(h * 0.5)} 7 -${n(h * 0.7)}`; });

/** A little house with a garden for a roof, lit from inside. */
const home = `<circle cx="1196" cy="700" r="250" fill="url(#n-lamp)"/>
    <path fill="url(#n-path)" d="M1174 764h50q10 40 70 74t70 62h-250q30 -50 34 -76t26 -60Z"/>
    <g fill="#a9c6c9"><circle cx="1270" cy="486" r="11" opacity=".34"/><circle cx="1284" cy="458" r="16" opacity=".26"/><circle cx="1276" cy="420" r="22" opacity=".18"/><circle cx="1296" cy="374" r="28" opacity=".1"/></g>
    <path fill="#5a4640" d="M1250 504h36v80h-36Z"/><path fill="#3e302d" d="M1272 504h14v80h-14Z"/><path fill="#6e5850" d="M1245 498h46v13h-46Z"/>
    <path fill="url(#n-wall)" d="M1092 636h208v132h-208Z"/><path fill="#3f2c22" opacity=".45" d="M1092 636h208v26q-104 16 -208 0Z"/>
    <path fill="none" stroke="#47321f" stroke-width="2.500" opacity=".75" d="M1092 674h208M1092 698h208M1092 722h208M1092 746h208"/>
    <path fill="#3d2a1e" d="M1084 762h224v10h-224Z"/>
    <path fill="#4a3120" d="M1164 768v-62a35 35 0 0 1 70 0v62Z"/><path fill="#ffdf9c" d="M1172 768v-62a27 27 0 0 1 54 0v62Z"/><path fill="#a4552f" d="M1199 679a27 27 0 0 1 27 27v62h-27Z"/><path fill="none" stroke="#7a3a20" stroke-width="2.500" d="M1213 684v84"/><circle cx="1205" cy="728" r="2.800" fill="#ffd98f"/>
    <g fill="#4a3120"><rect x="1106" y="672" width="52" height="50" rx="7"/><rect x="1240" y="672" width="50" height="50" rx="7"/></g><g fill="url(#n-pane)"><rect x="1112" y="678" width="40" height="38" rx="4"/><rect x="1246" y="678" width="38" height="38" rx="4"/></g>
    <path fill="none" stroke="#4a3120" stroke-width="4" d="M1132 678v38M1112 697h40M1265 678v38M1246 697h38"/>
    <path fill="#7a4d31" d="M1104 720h56v10h-56ZM1238 720h54v10h-54Z"/><g fill="#3b7a5a"><circle cx="1114" cy="717" r="7"/><circle cx="1128" cy="715" r="8"/><circle cx="1144" cy="717" r="7"/><circle cx="1250" cy="717" r="7"/><circle cx="1266" cy="715" r="8"/><circle cx="1281" cy="717" r="7"/></g><g fill="#f0917a"><circle cx="1120" cy="712" r="3.200"/><circle cx="1137" cy="712" r="3.200"/><circle cx="1257" cy="712" r="3.200"/><circle cx="1274" cy="711" r="3.200"/></g>
    <g fill="#1f5242"><circle cx="1084" cy="630" r="44"/><circle cx="1308" cy="630" r="44"/><circle cx="1128" cy="588" r="56"/><circle cx="1264" cy="590" r="56"/><circle cx="1196" cy="560" r="68"/><path d="M1064 610h264v50q-20 18 -44 4t-44 6 -44 -4 -44 6 -44 -8 -44 -4Z"/></g>
    <g fill="#2f6f54"><circle cx="1092" cy="622" r="34"/><circle cx="1134" cy="582" r="46"/><circle cx="1206" cy="552" r="56"/><circle cx="1270" cy="582" r="44"/><circle cx="1312" cy="622" r="32"/><circle cx="1200" cy="614" r="40"/></g>
    <g fill="#478a69"><circle cx="1106" cy="610" r="22"/><circle cx="1154" cy="564" r="29"/><circle cx="1218" cy="528" r="33"/><circle cx="1284" cy="564" r="24"/><circle cx="1320" cy="610" r="16"/><circle cx="1212" cy="598" r="20"/></g>
    <g fill="#68aa80" opacity=".8"><circle cx="1230" cy="514" r="15"/><circle cx="1164" cy="552" r="12"/><circle cx="1292" cy="554" r="10"/></g>
    <g fill="#f0917a">${[[1096, 634], [1128, 606], [1172, 580], [1184, 536], [1240, 566], [1250, 616], [1296, 600], [1312, 640], [1210, 634], [1150, 636]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.500"/>`).join("")}</g><g fill="#ffe0b0">${[[1112, 582], [1226, 542], [1274, 632], [1196, 602], [1080, 612], [1262, 544]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join("")}</g>
    <path fill="#5b4030" d="M1348 770v-54h7v54Z"/><circle cx="1351" cy="700" r="46" fill="url(#n-lamp)"/><path fill="#3d2a1e" d="M1340 690h23l-4 28h-15Z"/><path fill="#ffe7ae" d="M1344 694h15l-3 20h-9Z"/><path fill="#3d2a1e" d="M1338 690l13 -11 14 11Z"/>
    <g fill="#143c36"><circle cx="1070" cy="764" r="19"/><circle cx="1050" cy="770" r="13"/><circle cx="1318" cy="764" r="16"/></g><g fill="#225a49"><circle cx="1075" cy="759" r="11"/><circle cx="1321" cy="760" r="9"/></g>`;

export const night = (hut: boolean, shift = 0) => `<defs>
    <linearGradient id="n-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081329"/><stop offset=".34" stop-color="#0d2747"/><stop offset=".62" stop-color="#174b6a"/><stop offset=".8" stop-color="#286f7e"/><stop offset="1" stop-color="#4c918f"/></linearGradient>
    <radialGradient id="n-lamp"><stop offset="0" stop-color="#ffcf7d" stop-opacity=".6"/><stop offset=".45" stop-color="#ffb96a" stop-opacity=".2"/><stop offset="1" stop-color="#ffb96a" stop-opacity="0"/></radialGradient>
    <radialGradient id="n-halo"><stop offset="0" stop-color="#f6f1d9" stop-opacity=".34"/><stop offset=".3" stop-color="#cfe6e2" stop-opacity=".13"/><stop offset="1" stop-color="#cfe6e2" stop-opacity="0"/></radialGradient>
    <radialGradient id="n-far"><stop offset="0" stop-color="#a9cfe0" stop-opacity=".17"/><stop offset="1" stop-color="#a9cfe0" stop-opacity="0"/></radialGradient>
    <radialGradient id="n-aur"><stop offset="0" stop-color="#7fe0c8" stop-opacity=".17"/><stop offset=".5" stop-color="#7fe0c8" stop-opacity=".07"/><stop offset="1" stop-color="#7fe0c8" stop-opacity="0"/></radialGradient>
    <linearGradient id="n-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d5a70"/><stop offset="1" stop-color="#286873"/></linearGradient>
    <linearGradient id="n-peak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#286579"/><stop offset="1" stop-color="#33747f"/></linearGradient>
    <linearGradient id="n-lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#296a78"/><stop offset=".3" stop-color="#1a5268"/><stop offset="1" stop-color="#0d3149"/></linearGradient>
    <linearGradient id="n-mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3dd" stop-opacity="0"/><stop offset=".6" stop-color="#bfe3dd" stop-opacity=".1"/><stop offset="1" stop-color="#bfe3dd" stop-opacity="0"/></linearGradient>
    <linearGradient id="n-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3143"/><stop offset="1" stop-color="#071a29"/></linearGradient>
    <linearGradient id="n-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4934"/><stop offset=".45" stop-color="#8a6044"/><stop offset="1" stop-color="#54392a"/></linearGradient>
    <linearGradient id="n-pane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c0"/><stop offset="1" stop-color="#ffc870"/></linearGradient>
    <linearGradient id="n-path" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98f" stop-opacity=".5"/><stop offset="1" stop-color="#ffd98f" stop-opacity=".03"/></linearGradient>
  </defs>
  <path fill="#081329" d="M0 -170h1600v175H0Z"/><path fill="url(#n-sky)" d="M0 0h1600v700H0Z"/>
  <ellipse cx="510" cy="150" rx="620" ry="120" fill="url(#n-far)" transform="rotate(-32 510 150)"/><ellipse cx="560" cy="120" rx="420" ry="56" fill="url(#n-far)" transform="rotate(-32 560 120)"/>
  <g fill="url(#n-aur)"><ellipse cx="300" cy="370" rx="620" ry="130" transform="rotate(-6 300 370)"/><ellipse cx="860" cy="330" rx="560" ry="120" transform="rotate(7 860 330)"/><ellipse cx="1420" cy="390" rx="460" ry="110" transform="rotate(-8 1420 390)"/></g>
  <g fill="#f6f1d9">${stars}${bright}</g>
  <circle cx="1330" cy="170" r="330" fill="url(#n-halo)"/><circle cx="1330" cy="170" r="84" fill="#f6f1d9" opacity=".07"/><circle cx="1330" cy="170" r="56" fill="#f6f1d9"/><g fill="#dcd8c0" opacity=".75"><circle cx="1312" cy="156" r="12"/><circle cx="1345" cy="186" r="15"/><circle cx="1349" cy="146" r="7"/><circle cx="1318" cy="192" r="6"/></g>
  <path fill="url(#n-peak)" d="M-20 660V560L90 470 150 520 262 408 352 500 420 452 560 580 700 540 820 590 960 520 1060 572 1180 440 1262 520 1376 390 1470 500 1530 462 1620 540V680H-20Z"/>
  <path fill="#7db5b8" opacity=".42" d="M262 408L352 500 316 494 298 520 274 470ZM1376 390L1470 500 1428 490 1408 520 1384 456ZM1180 440L1262 520 1226 514 1204 520ZM90 470L150 520 120 518ZM420 452L520 544 470 524 440 520Z"/>
  <path fill="url(#n-mist)" d="M0 500h1600v150H0Z"/>
  <path fill="url(#n-hill)" d="M-20 700V604q150 -72 330 -26t330 34 330 -8 330 -34 320 20v110Z"/>
  ${shore}
  <path fill="url(#n-lake)" d="M0 664h1600v240H0Z"/><path fill="#9fd0cf" opacity=".25" d="M0 663h1600v3H0Z"/><path fill="url(#n-mist)" d="M0 610h1600v110H0Z"/>
  <g fill="#f6f1d9">${many(11, (i) => { const w = 118 - i * 7 + r(-14, 14); return `<rect x="${n(1330 - w / 2 + r(-12, 12))}" y="${674 + i * 11}" width="${n(w)}" height="3.500" rx="1.700" opacity="${Math.round((0.5 - i * 0.035) * 100) / 100}"/>`; })}</g>
  <g fill="#a9d6d6">${many(26, () => { const w = r(26, 96); return `<rect x="${n(r(0, 1540))}" y="${n(r(676, 790))}" width="${n(w)}" height="2" rx="1" opacity=".16"/>`; })}</g>
  <path fill="#0b2a3c" d="M-20 780C120 736 300 748 440 786S660 836 760 846V900H-20Z"/>
  <path fill="url(#n-land)" d="M-20 836q220 -50 480 -18t460 -10q90 -36 190 -44t230 4 280 20V910H-20Z"/>
  <path fill="none" stroke="#143c4d" stroke-width="2.500" stroke-linecap="round" d="${grass}"/>
  ${near}
  ${hut ? `<g transform="translate(${shift})">${home}</g>` : ""}`;
