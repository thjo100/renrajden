// /julklapp när julklappen är slut: bara text. E-postadressen kommer från årets lopp (src/cms/).
import "@fontsource/big-shoulders-display/latin-700";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/familjen-grotesk/latin-400";
import "@fontsource/familjen-grotesk/latin-700";
import "@fontsource/jetbrains-mono/latin-600";
import "./styles.css";
import "./julklapp.css";
import { refreshContent } from "./cms/runtime.js";

refreshContent();
