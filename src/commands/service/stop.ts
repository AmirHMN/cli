import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class ServiceStop extends Command {
  static description = 'stop a running service';

  static examples = [
    {
      description: 'Pick a service from an interactive list',
      command: '<%= config.bin %> service stop',
    },
    {
      description: 'Stop a specific service by name',
      command: '<%= config.bin %> service stop --service my-app',
    },
    {
      description: 'Same, using the short flag',
      command: '<%= config.bin %> service stop -s my-app',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service to stop'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceStop);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {'not_status': 'pending'}, 'Stop Service');
    if (!selected_service) {
      return;
    }

    await this.send_request(cli, selected_service);
  }

  async send_request(cli: Command, selected_service: string): Promise<void> {
    try {
      const {data} = await axios.get<ApiResponse>(`services/${selected_service}/stop/`, this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Service ${ui.value(selected_service)} is stopping.`));
        cli.log(ui.hint(`Bring it back with ${ui.cmd(`chabok service start -s ${selected_service}`)}`));
      } else {
        cli.log(ui.error(`Could not stop ${ui.value(selected_service)}. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to stop service.', {
        endpoint: `services/${selected_service}/stop/`,
        serviceName: selected_service,
        operation: 'Stop Service'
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
