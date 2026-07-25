import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class ServiceStart extends Command {
  static description = 'start a stopped service';

  static examples = [
    {
      description: 'Pick a service from an interactive list',
      command: '<%= config.bin %> service start',
    },
    {
      description: 'Start a specific service by name',
      command: '<%= config.bin %> service start --service my-app',
    },
    {
      description: 'Same, using the short flag',
      command: '<%= config.bin %> service start -s my-app',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service to start'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceStart);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {'not_status': 'pending'}, 'Start Service');
    if (!selected_service) {
      return;
    }

    await this.send_request(cli, selected_service);
  }

  async send_request(cli: Command, selected_service: string): Promise<void> {
    try {
      const {data} = await axios.get<ApiResponse>(`services/${selected_service}/start/`, this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Service ${ui.value(selected_service)} is starting.`));
        cli.log(ui.hint(`Follow its output with ${ui.cmd(`chabok service logs -s ${selected_service}`)}`));
      } else {
        cli.log(ui.error(`Could not start ${ui.value(selected_service)}. ${data.message || 'Check the service status and try again.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to start service.', {
        endpoint: `services/${selected_service}/start/`,
        serviceName: selected_service,
        operation: 'Start Service'
      });

      if (errorInfo.status === 404) {
        cli.log(ui.error(`Service ${ui.value(selected_service)} was not found.`));
        cli.log(ui.hint(`Check the available names with ${ui.cmd('chabok service list')}`));
      } else {
        cli.log(ui.error(errorInfo.message));
      }
      logErrorDetails(errorInfo, cli);
    }
  }
}
