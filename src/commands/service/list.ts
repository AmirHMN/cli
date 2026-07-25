import Command from "../../base.js";
import { printTable } from "@oclif/table";
import * as ui from "../../ui.js";
import {handleApiError, logErrorDetails} from "../../helper.js";

export default class ServiceList extends Command {
  static description = "list the services on your account";

  static examples = [
    {
      description: 'List every service on the active account',
      command: '<%= config.bin %> service list',
    },
    {
      description: 'Switch account first, then list that account’s services',
      command: '<%= config.bin %> account use -u me@example.com && <%= config.bin %> service list',
    },
  ];

  static flags = {
    ...Command.flags,
  };

  public async run(): Promise<void> {
    await this.parse(ServiceList);
    const cli = this;
    try {
      await this.init_run();

      if (!(await this.require_login())) {
        return;
      }

      const all_services = await this.get_services();
      if (all_services.length === 0) {
        cli.log(ui.info('You have no services yet.'));
        cli.log(ui.hint('Create one at https://hub.chabokan.net, then come back here'));
        return;
      }

      const services_data = all_services.map((service) => ({
        Service: service.value,
        Platform: service.platform,
      }));
      printTable({
        data: services_data,
        columns: ["Service", "Platform"],
      });
      cli.log(ui.hint(`Act on one with ${ui.cmd('chabok service logs -s <name>')}, ${ui.cmd('restart')}, ${ui.cmd('stop')} …`));
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch services list.', {
        endpoint: 'services/',
        operation: 'List Services'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }
}
