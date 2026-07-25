import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails} from "../../helper.js";
import * as ui from "../../ui.js";
import inquirer from 'inquirer';
import axios from "axios";
import type {ApiResponse} from "../../types.js";

export default class ServiceResize extends Command {
  static description = 'change the RAM, CPU and disk allocated to a service';

  static examples = [
    {
      description: 'Choose the service and every resource interactively',
      command: '<%= config.bin %> service resize',
    },
    {
      description: 'Resize a service in one non-interactive command',
      command: '<%= config.bin %> service resize -s my-app --ram 2 --cpu 1 --disk 10',
    },
    {
      description: 'Set only the RAM and pick the rest from the prompts',
      command: '<%= config.bin %> service resize -s my-app --ram 4',
    },
  ];

  static flags = {
    ...Command.flags,
    service: Flags.string({char: 's', description: 'name of the service to resize'}),
    ram: Flags.string({char: 'r', description: 'RAM in GB, in steps of 0.5 (e.g. 0.5, 1, 2)'}),
    cpu: Flags.string({char: 'c', description: 'CPU cores, in steps of 0.5 (e.g. 0.5, 1, 2)'}),
    disk: Flags.string({char: 'd', description: 'disk in GB, in steps of 5 (e.g. 5, 10, 30)'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(ServiceResize);
    const cli = this;
    await this.init_run();
    let selected_ram: string | undefined = flags.ram;
    let selected_cpu: string | undefined = flags.cpu;
    let selected_disk: string | undefined = flags.disk;

    if (!(await this.require_login())) {
      return;
    }

    const selected_service = await this.select_service(
      flags.service,
      {'not_status': 'pending', 'has_custom_plan': 'true'},
      'Resize Service',
    );
    if (!selected_service) {
      return;
    }

    if (!selected_ram) {
      const {ram} = await inquirer.prompt<{ram: string}>({
        type: 'select',
        message: 'RAM:',
        name: 'ram',
        choices: [
          {value: "0.5", name: "0.5 GB"},
          {value: "1", name: "1 GB"},
          {value: "2", name: "2 GB"},
          {value: "4", name: "4 GB"},
          {value: "6", name: "6 GB"},
          {value: "8", name: "8 GB"},
        ]
      });
      selected_ram = ram;
    }

    if (!selected_cpu) {
      const {cpu} = await inquirer.prompt<{cpu: string}>({
        type: 'select',
        message: 'CPU:',
        name: 'cpu',
        choices: [
          {value: "0.5", name: "0.5 core"},
          {value: "1", name: "1 core"},
          {value: "2", name: "2 cores"},
          {value: "3", name: "3 cores"},
          {value: "4", name: "4 cores"},
        ]
      });
      selected_cpu = cpu;
    }

    if (!selected_disk) {
      const {disk} = await inquirer.prompt<{disk: string}>({
        type: 'select',
        message: 'Disk:',
        name: 'disk',
        choices: [
          {value: "5", name: "5 GB"},
          {value: "10", name: "10 GB"},
          {value: "15", name: "15 GB"},
          {value: "30", name: "30 GB"},
          {value: "40", name: "40 GB"},
          {value: "50", name: "50 GB"},
        ]
      });
      selected_disk = disk;
    }

    if (!selected_ram || !selected_cpu || !selected_disk) {
      cli.log(ui.error('RAM, CPU and disk are all required.'));
      return;
    }

    let wrong_value = false;
    const ramNum = Number.parseFloat(selected_ram);
    const cpuNum = Number.parseFloat(selected_cpu);
    const diskNum = Number.parseFloat(selected_disk);

    if (Number.isNaN(ramNum) || ramNum % 0.5 !== 0) {
      cli.log(ui.error(`RAM must be a multiple of 0.5 GB, got ${ui.value(selected_ram)}.`));
      wrong_value = true;
    }
    if (Number.isNaN(cpuNum) || cpuNum % 0.5 !== 0) {
      cli.log(ui.error(`CPU must be a multiple of 0.5 cores, got ${ui.value(selected_cpu)}.`));
      wrong_value = true;
    }
    if (Number.isNaN(diskNum) || diskNum % 5 !== 0) {
      cli.log(ui.error(`Disk must be a multiple of 5 GB, got ${ui.value(selected_disk)}.`));
      wrong_value = true;
    }

    if (wrong_value) {
      cli.log(ui.hint(`Example: ${ui.cmd(`chabok service resize -s ${selected_service} --ram 2 --cpu 1 --disk 10`)}`));
      return;
    }

    await this.send_request(cli, selected_service, selected_ram, selected_cpu, selected_disk);
  }

  async send_request(cli: Command, selected_service: string, ram: string, cpu: string, disk: string): Promise<void> {
    try {
      const {data} = await axios.post<ApiResponse>(`services/${selected_service}/resize/`,
        {
          ram,
          cpu,
          disk,
        },
        this.axiosConfig);
      if (data.success) {
        cli.log(ui.success(`Service ${ui.value(selected_service)} resized to ${ui.value(`${ram} GB RAM`)}, ${ui.value(`${cpu} CPU`)}, ${ui.value(`${disk} GB disk`)}.`));
        cli.log(ui.hint(`Restart it to apply the new limits: ${ui.cmd(`chabok service restart -s ${selected_service}`)}`));
      } else {
        cli.log(ui.error(`Could not resize ${ui.value(selected_service)}. ${data.message || 'Check the resource values and try again.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to resize service.', {
        endpoint: `services/${selected_service}/resize/`,
        serviceName: selected_service,
        operation: 'Resize Service'
      });

      if (errorInfo.status === 404) {
        cli.log(ui.error(`Service ${ui.value(selected_service)} was not found.`));
        cli.log(ui.hint(`Check the available names with ${ui.cmd('chabok service list')}`));
      } else if (errorInfo.status === 400 || errorInfo.status === 422) {
        cli.log(ui.error(errorInfo.message));
        cli.log(ui.hint('RAM and CPU go in steps of 0.5; disk goes in steps of 5'));
      } else {
        cli.log(ui.error(errorInfo.message));
      }
      logErrorDetails(errorInfo, cli);
    }
  }
}
