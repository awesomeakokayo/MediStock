import { Atkinson_Hyperlegible, Fraunces, IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif, JetBrains_Mono, Libre_Franklin, Manrope, Source_Sans_3, Source_Serif_4, Space_Grotesk } from "next/font/google";

/*
 * Design-study fonts (Round 3). next/font self-hosts them at build time; preload is off so a page
 * only downloads the faces its theme tokens (src/styles/r3-themes.css) actually use.
 */
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", preload: false });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", preload: false });
const sourceSans = Source_Sans_3({ subsets: ["latin"], variable: "--font-source-sans", preload: false });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", preload: false });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space", preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", preload: false });
const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-atkinson", preload: false });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", preload: false });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-instrument", preload: false });
const franklin = Libre_Franklin({ subsets: ["latin"], variable: "--font-franklin", preload: false });

/** Every study theme's faces (used under /r3). */
export const studyFontVars = [plex, plexMono, fraunces, sourceSans, sourceSerif, space, jetbrains, atkinson, manrope, instrument, franklin].map((f) => f.variable).join(" ");

/** Stock Book only: Fraunces display, Source Sans text, Source Serif figures (used at /). */
export const stockBookFontVars = [fraunces, sourceSans, sourceSerif].map((f) => f.variable).join(" ");
