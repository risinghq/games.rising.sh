// The component sheets in cascade order. Each module imports its own sheet, but the order a bundler
// links them in follows the import graph, and these rules tie on specificity: a later sheet overrides
// an earlier one (the Last Stand end screen over the report panel, the four-player sides over all).
// main.ts imports this first, so the order stays the one written here.
import "./awareness.css";
import "./command.css";
import "./survival.css";
import "./report/report.css";
import "./career.css";
import "./ops.css";
import "./openers.css";
import "./salvage.css";
import "./powers.css";
import "./objectives.css";
import "./selection-panel.css";
import "./random-panel.css";
import "./map-preview.css";
import "./four-sides.css";
