import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class CloudserverStart extends Command {
  static description = 'turn on a cloud server';

  static examples = [
    {
      description: 'Pick a cloud server from an interactive list',
      command: '<%= config.bin %> cloudserver start',
    },
    {
      description: 'Turn on a specific cloud server by hostname',
      command: '<%= config.bin %> cloudserver start --hostname my-vps',
    },
  ];

  static flags = {
    ...Command.flags,
    hostname: Flags.string({description: 'hostname of the cloud server to turn on'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(CloudserverStart);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected = await this.select_cloud_server(flags.hostname, 'Start Cloudserver');
    if (!selected) {
      return;
    }

    try {
      const {data} = await axios.post<ApiResponse>('cloudservers/start/', {cloud_server_id: selected.id}, this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Cloud server ${ui.value(selected.hostname)} is starting.`));
      } else {
        cli.log(ui.error(`Could not start ${ui.value(selected.hostname)}. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to start cloud server.', {
        endpoint: 'cloudservers/start/',
        operation: 'Start Cloudserver'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
