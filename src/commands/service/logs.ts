import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

interface LogsResponse extends ApiResponse {
  logs?: string;
}

export default class ServiceLogs extends Command {
  static description = 'read the latest logs from a service';

  static examples = [
    {
      description: 'Pick a service from an interactive list',
      command: '<%= config.bin %> service logs',
    },
    {
      description: 'Read logs for a specific service',
      command: '<%= config.bin %> service logs --service my-app',
    },
    {
      description: 'Search the logs for errors',
      command: '<%= config.bin %> service logs -s my-app | grep -i error',
    },
    {
      description: 'Save the logs to a file',
      command: '<%= config.bin %> service logs -s my-app > my-app.log',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service to read logs from'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceLogs);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {}, 'Fetch Logs');
    if (!selected_service) {
      return;
    }

    await this.send_request(cli, selected_service);
  }

  async send_request(cli: Command, selected_service: string): Promise<void> {
    try {
      const {data} = await axios.get<LogsResponse>(`services/${selected_service}/logs/`, this.axiosConfig);
      if (data.success && data.logs) {
        // Logs go out verbatim so they stay pipeable into grep, tee and friends.
        cli.log(data.logs);
      } else {
        cli.log(ui.info(`No logs yet for ${ui.value(selected_service)}.`));
        cli.log(ui.hint('A service that has just started may take a moment to produce output'));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch service logs.', {
        endpoint: `services/${selected_service}/logs/`,
        serviceName: selected_service,
        operation: 'Fetch Logs'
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
