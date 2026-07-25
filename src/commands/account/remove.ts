import inquirer from "inquirer";
import * as ui from "../../ui.js";
import { isEmptyObject, read_config_file } from "../../helper.js";
import Command from "../../base.js";

export default class AccountRemove extends Command {
  static description = "sign out of an account and forget its stored token";

  static examples = [
    {
      description: 'Pick the account to sign out of',
      command: '<%= config.bin %> account remove',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    const cli = this;
    await this.parse(AccountRemove);
    const config_json = read_config_file();

    if (isEmptyObject(config_json.users)) {
      cli.log(ui.info('There are no logged-in accounts to remove.'));
      return;
    }

    const { user } = await inquirer.prompt<{user: string}>({
      type: "select",
      message: "Sign out of which account?",
      name: "user",
      choices: Object.keys(config_json.users),
    });

    if (user in config_json.users) {
      delete config_json.users[user];
      if (config_json.default_user === user) {
        // Fall back to any remaining account so the CLI stays usable.
        config_json.default_user = Object.keys(config_json.users)[0] ?? "";
      }
      await this.write_config(config_json);
      cli.log(ui.success(`Signed out of ${ui.value(user)}.`));
      if (config_json.default_user) {
        cli.log(ui.hint(`Now using ${ui.value(config_json.default_user)}`));
      } else {
        cli.log(ui.hint(`No accounts left — run ${ui.cmd('chabok login')} to sign in again`));
      }
    } else {
      cli.log(ui.error(`No account named ${ui.value(user)} is logged in.`));
    }
  }
}
