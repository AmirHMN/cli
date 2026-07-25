import { Flags } from "@oclif/core";
import Command from "../../base.js";
import { handleApiError, logErrorDetails } from "../../helper.js";
import * as ui from "../../ui.js";
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class ServiceRestart extends Command {
  static description = "restart a service";

  static examples = [
    {
      description: 'Pick a service from an interactive list',
      command: '<%= config.bin %> service restart',
    },
    {
      description: 'Restart a specific service by name',
      command: '<%= config.bin %> service restart --service my-app',
    },
    {
      description: 'Restart, then tail the logs to confirm it came back up',
      command: '<%= config.bin %> service restart -s my-app && <%= config.bin %> service logs -s my-app',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({ char: "s", description: "name of the service to restart" }),
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(ServiceRestart);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {not_status: "pending"}, "Restart Service");
    if (!selected_service) {
      return;
    }

    await this.send_request(cli, selected_service);
  }

  async send_request(cli: Command, selected_service: string): Promise<void> {
    try {
      const { data } = await axios.get<ApiResponse>(
        `services/${selected_service}/restart/`,
        this.axiosConfig
      );
      if (data.success) {
        cli.log(ui.success(`Service ${ui.value(selected_service)} is restarting.`));
        cli.log(ui.hint(`Follow its output with ${ui.cmd(`chabok service logs -s ${selected_service}`)}`));
      } else {
        cli.log(ui.error(`Could not restart ${ui.value(selected_service)}. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to restart service.', {
        endpoint: `services/${selected_service}/restart/`,
        serviceName: selected_service,
        operation: 'Restart Service'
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
