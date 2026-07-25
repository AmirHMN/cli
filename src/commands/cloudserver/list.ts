import Command from "../../base.js";
import * as ui from "../../ui.js";
import {handleApiError, logErrorDetails, extractRecords} from "../../helper.js";
import axios from "axios";

export default class CloudserverList extends Command {
  static description = "list the cloud servers (VPS) on your account";

  static examples = [
    {
      description: 'List every cloud server on the active account',
      command: '<%= config.bin %> cloudserver list',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    await this.parse(CloudserverList);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    try {
      const {data} = await axios.get<unknown>('cloudservers/', this.axiosConfig);
      const cloudservers = extractRecords(data, ['user_cloud_servers', 'cloudservers', 'results', 'data']);

      if (cloudservers.length === 0) {
        cli.log(ui.info('You have no cloud servers yet.'));
        cli.log(ui.hint('Create one at https://hub.chabokan.net'));
        return;
      }

      // The internal id is plumbing for the API, not something the user
      // needs — every command refers to cloud servers by hostname instead.
      const displayRecords = cloudservers.map(({id: _id, ...rest}) => rest);
      ui.printRecords(displayRecords);
      cli.log(ui.hint(`Act on one with ${ui.cmd('chabok cloudserver restart')}, ${ui.cmd('start')}, ${ui.cmd('stop')} …`));
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch cloud servers list.', {
        endpoint: 'cloudservers/',
        operation: 'List Cloudservers'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
