import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import inquirer from 'inquirer';
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class CloudserverDelete extends Command {
  static description = 'permanently delete a cloud server';

  static examples = [
    {
      description: 'Pick a cloud server from an interactive list, then confirm',
      command: '<%= config.bin %> cloudserver delete',
    },
    {
      description: 'Delete a specific cloud server without a confirmation prompt',
      command: '<%= config.bin %> cloudserver delete --hostname my-vps --yes',
    },
  ];

  static flags = {
    ...Command.flags,
    hostname: Flags.string({description: 'hostname of the cloud server to delete'}),
    yes: Flags.boolean({char: 'y', description: 'skip the confirmation prompt', default: false}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(CloudserverDelete);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected = await this.select_cloud_server(flags.hostname, 'Delete Cloudserver');
    if (!selected) {
      return;
    }

    if (!flags.yes) {
      const {confirmed} = await inquirer.prompt<{confirmed: boolean}>({
        type: 'confirm',
        name: 'confirmed',
        message: `Delete cloud server ${selected.hostname}? This cannot be undone.`,
        default: false,
      });
      if (!confirmed) {
        cli.log(ui.info('Cancelled.'));
        return;
      }
    }

    try {
      const {data} = await axios.post<ApiResponse>('cloudservers/delete/', {cloud_server_id: selected.id}, this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Cloud server ${ui.value(selected.hostname)} was deleted.`));
      } else {
        cli.log(ui.error(`Could not delete ${ui.value(selected.hostname)}. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to delete cloud server.', {
        endpoint: 'cloudservers/delete/',
        operation: 'Delete Cloudserver'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
