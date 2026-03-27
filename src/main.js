import "./styles.css";
import { createAppController } from "./appController.js";

const root = document.getElementById("app");
const app = createAppController(root);

app.start();
