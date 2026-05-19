import { CliApp } from './interfaces/cli/CliApp.js';

const app = new CliApp();
app.run(process.argv.slice(2));
