import Command from "../../base.js";
import * as ui from "../../ui.js";
import {handleApiError, logErrorDetails, extractRecords} from "../../helper.js";
import axios from "axios";

export default class WalletList extends Command {
  static description = "list the wallets on your account";

  static examples = [
    {
      description: 'Show every wallet and its balance',
      command: '<%= config.bin %> wallet list',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    await this.parse(WalletList);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    try {
      const {data} = await axios.get<unknown>('wallets/', this.axiosConfig);
      const wallets = extractRecords(data, ['wallets', 'results', 'data']);

      if (wallets.length === 0) {
        cli.log(ui.info('You have no wallets yet.'));
        return;
      }

      ui.printRecords(wallets);
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch wallets.', {
        endpoint: 'wallets/',
        operation: 'List Wallets'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
