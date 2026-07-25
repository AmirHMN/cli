import Command from "../../base.js";
import { printTable } from "@oclif/table";
import * as ui from "../../ui.js";
import { isDebug } from "../../helper.js";

export default class AccountList extends Command {
  static description = "list the accounts you are logged in to";

  static examples = [
    {
      description: 'Show every logged-in account and which one is active',
      command: '<%= config.bin %> account list',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    await this.parse(AccountList);
    const cli = this;
    try {
      await this.init_run();
      const config_json = await this.read_config();
      const accounts = Object.keys(config_json.users);

      if (accounts.length === 0) {
        cli.log(ui.info('You are not logged in to any account.'));
        cli.log(ui.hint(`Run ${ui.cmd('chabok login')} to get started`));
        return;
      }

      const accounts_data = accounts.map((account: string) => ({
        Account: account,
        Active: account === config_json.default_user ? "yes" : "",
      }));
      printTable({
        data: accounts_data,
        columns: ["Account", "Active"],
      });
      if (accounts.length > 1) {
        cli.log(ui.hint(`Switch with ${ui.cmd('chabok account use')}`));
      }
    } catch (error) {
      cli.log(ui.error('Could not read your accounts.'));
      if (isDebug()) {
        cli.log(String(error));
      }
    }
  }
}
