import { Flags } from "@oclif/core";
import inquirer from "inquirer";
import * as ui from "../../ui.js";
import { isEmptyObject, read_config_file } from "../../helper.js";
import Command from "../../base.js";

export default class AccountUse extends Command {
  static description = "switch the active account";

  static examples = [
    {
      description: 'Pick the account to switch to from a list',
      command: '<%= config.bin %> account use',
    },
    {
      description: 'Switch to a specific account without prompting',
      command: '<%= config.bin %> account use --user me@example.com',
    },
  ];

  static flags = {
    ...Command.flags,
    user: Flags.string({ char: "u", description: "email of the account to switch to" }),
  };

  public async run(): Promise<void> {
    const cli = this;
    const { flags } = await this.parse(AccountUse);
    const config_json = read_config_file();
    let default_user = flags.user;

    if (isEmptyObject(config_json.users)) {
      cli.log(ui.error('You are not logged in to any account.'));
      cli.log(ui.hint(`Run ${ui.cmd('chabok login')} first`));
      return;
    }

    if (!flags.user) {
      const { user } = await inquirer.prompt<{user: string}>({
        type: "select",
        message: "Switch to which account?",
        name: "user",
        default: config_json.default_user,
        choices: Object.keys(config_json.users),
      });
      default_user = user;
    }

    if (default_user && default_user in config_json.users) {
      config_json.default_user = default_user;
      await this.write_config(config_json);
      cli.log(ui.success(`Now using ${ui.value(default_user)}.`));
    } else {
      cli.log(ui.error(`No account named ${ui.value(String(default_user))} is logged in.`));
      cli.log(ui.hint(`See your accounts with ${ui.cmd('chabok account list')}`));
    }
  }
}
