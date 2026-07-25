import {Flags} from '@oclif/core'
import Command from "../../../base.js"
import {handleApiError, logErrorDetails} from "../../../helper.js";
import * as ui from "../../../ui.js";
import inquirer from 'inquirer';
import axios from "axios";
import type {DomainResponse} from "../../../types.js";

export default class ServiceDomainAdd extends Command {
  static description = 'connect a custom domain to a service';

  static examples = [
    {
      description: 'Pick the service and enter the domain interactively',
      command: '<%= config.bin %> service domain add',
    },
    {
      description: 'Connect a domain in one non-interactive command',
      command: '<%= config.bin %> service domain add -s my-app -d www.example.com',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service to connect the domain to'}),
    domain: Flags.string({char: 'd', description: 'domain name to connect, e.g. www.example.com'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceDomainAdd);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(flags.service, {}, 'Connect Domain');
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
      const {data} = await axios.post<DomainResponse>(
        `services/${selected_service}/domain/`,
        {domain_name},
        this.axiosConfig,
      );
      if (data.success === false) {
        cli.log(ui.error(`Could not connect ${ui.value(domain_name)}. ${data.message || 'Check the domain name and try again.'}`));
        return;
      }
      cli.log(ui.success(`Connected ${ui.value(domain_name)} to ${ui.value(selected_service)}.`));
      cli.log(ui.hint('Point the domain\'s DNS records at Chabokan for it to start serving traffic'));
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to connect domain.', {
        endpoint: `services/${selected_service}/domain/`,
        serviceName: selected_service,
        operation: 'Connect Domain'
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
