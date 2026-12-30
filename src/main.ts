import { mount } from "svelte";
import "@fontsource-variable/nunito/index.css";
import "@fontsource-variable/fraunces/index.css";
import App from "./App.svelte";
mount(App, { target: document.getElementById("app")! });
