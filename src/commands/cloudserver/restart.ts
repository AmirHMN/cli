import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class CloudserverRestart extends Command {
  static description = 'restart a cloud server';

  static examples = [
    {
      description: 'Pick a cloud server from an interactive list',
      command: '<%= config.bin %> cloudserver restart',
    },
    {
      description: 'Restart a specific cloud server by hostname',
      command: '<%= config.bin %> cloudserver restart --hostname my-vps',
    },
  ];

  static flags = {
    ...Command.flags,
    hostname: Flags.string({description: 'hostname of the cloud server to restart'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(CloudserverRestart);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected = await this.select_cloud_server(flags.hostname, 'Restart Cloudserver');
    if (!selected) {
      return;
    }

    try {
      const {data} = await axios.post<ApiResponse>('cloudservers/restart/', {cloud_server_id: selected.id}, this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Cloud server ${ui.value(selected.hostname)} is restarting.`));
      } else {
        cli.log(ui.error(`Could not restart ${ui.value(selected.hostname)}. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to restart cloud server.', {
        endpoint: 'cloudservers/restart/',
        operation: 'Restart Cloudserver'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
