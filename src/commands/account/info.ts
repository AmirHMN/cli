import Command from "../../base.js";
import * as ui from "../../ui.js";
import {handleApiError, logErrorDetails, isObject} from "../../helper.js";
import axios from "axios";
import type {UserInfo} from "../../types.js";

export default class AccountInfo extends Command {
  static description = "show information about the active account";

  static examples = [
    {
      description: 'Show the active account\'s details',
      command: '<%= config.bin %> account info',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    await this.parse(AccountInfo);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    try {
      const {data} = await axios.get<UserInfo>('accounts/info/', this.axiosConfig);
      if (!isObject(data.user)) {
        cli.log(ui.info('No account information was returned.'));
        return;
      }

      ui.printRecord(data.user as Record<string, unknown>);
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch account information.', {
        endpoint: 'accounts/info/',
        operation: 'Account Info'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
