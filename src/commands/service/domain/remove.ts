import {Flags} from '@oclif/core'
import Command from "../../../base.js"
import {handleApiError, logErrorDetails} from "../../../helper.js";
import * as ui from "../../../ui.js";
import inquirer from 'inquirer';
import axios from "axios";
import type {ApiResponse} from "../../../types.js";

export default class ServiceDomainRemove extends Command {
  static description = 'disconnect a custom domain from a service';

  static examples = [
    {
      description: 'Pick the service and enter the domain interactively',
      command: '<%= config.bin %> service domain remove',
    },
    {
      description: 'Disconnect a domain in one non-interactive command',
      command: '<%= config.bin %> service domain remove -s my-app -d www.example.com',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service the domain is connected to'}),
    domain: Flags.string({char: 'd', description: 'domain name to disconnect'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceDomainRemove);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {}, 'Disconnect Domain');
    if (!selected_service) {
      return;
    }

    let domain_name = flags.domain;
    if (!domain_name) {
      ({domain_name} = await inquirer.prompt<{domain_name: string}>({
        type: 'input',
        message: 'Domain name:',
        name: 'domain_name',
        validate(input: string) {
          return input.trim().length > 0 || 'Domain name cannot be empty';
        },
      }));
    }

    await this.send_request(cli, selected_service, domain_name.trim());
  }

  async send_request(cli: Command, selected_service: string, domain_name: string): Promise<void> {
    try {
      const {data} = await axios.delete<ApiResponse>(
        `services/${selected_service}/domain/${domain_name}/`,
        this.axiosConfig,
      );
      if (data?.success === false) {
        cli.log(ui.error(`Could not disconnect ${ui.value(domain_name)}. ${data.message || 'Check the domain name and try again.'}`));
        return;
      }
      cli.log(ui.success(`Disconnected ${ui.value(domain_name)} from ${ui.value(selected_service)}.`));
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to disconnect domain.', {
        endpoint: `services/${selected_service}/domain/${domain_name}/`,
        serviceName: selected_service,
        operation: 'Disconnect Domain'
      });

      if (errorInfo.status === 404) {
        cli.log(ui.error(`Domain ${ui.value(domain_name)} was not found on ${ui.value(selected_service)}.`));
      } else {
        cli.log(ui.error(errorInfo.message));
      }
      logErrorDetails(errorInfo, cli);
    }
  }
}
