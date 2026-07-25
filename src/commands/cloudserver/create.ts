import {Flags} from '@oclif/core'
import Command from "../../base.js"
import {handleApiError, logErrorDetails, extractRecords, isObject, stripHtml} from "../../helper.js";
import * as ui from "../../ui.js";
import inquirer from 'inquirer';
import axios from "axios";
import type {ApiResponse} from "../../types.js";

interface Choice {
  value: string;
  name: string;
}

export default class CloudserverCreate extends Command {
  static description = 'create a new cloud server (VPS) — walks through provider, location, plan, OS and wallet';

  static examples = [
    {
      description: 'Create a cloud server, choosing every option interactively',
      command: '<%= config.bin %> cloudserver create',
    },
    {
      description: 'Skip the hostname prompt',
      command: '<%= config.bin %> cloudserver create --hostname my-vps',
    },
  ];

  static flags = {
    ...Command.flags,
    hostname: Flags.string({description: 'hostname for the new cloud server'}),
    wallet: Flags.string({description: 'name of the wallet to pay from'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(CloudserverCreate);
    const cli = this;
    await this.init_run();

    if (!(await this.require_login())) {
      return;
    }

    const cloud = await this.pick('cloud provider', 'get', 'cloudservers/cloud/', undefined, ['clouds']);
    if (!cloud) return;

    const locationResult = await this.pick_location(cloud.value);
    if (!locationResult) return;
    const {location, descriptionConfirmed} = locationResult;

    const plan = await this.pick('plan', 'post', 'cloudservers/plans/', {cloud_location_id: location.value}, ['plans'], (r) =>
      ({value: String(r.id), name: `${r.cpu} CPU / ${r.ram} MB RAM / ${r.disk} GB disk — ${r.hourly_price} per hour`}));
    if (!plan) return;

    const osTemplate = await this.pick('operating system', 'post', 'cloudservers/os/', {cloud_plan_id: plan.value}, ['cloud_base_templates'], (r) =>
      ({value: String(r.id), name: String(r.name)}));
    if (!osTemplate) return;

    const osVersion = await this.pick('OS version', 'post', 'cloudservers/os/versions/', {cloud_template_name: osTemplate.name, cloud_plan_id: plan.value}, ['cloud_template_versions'], (r) =>
      ({value: String(r.id), name: String(r.name)}));
    if (!osVersion) return;

    const hostname = await this.pick_hostname(flags.hostname);
    if (!hostname) return;

    const wallet = await this.select_wallet(flags.wallet);
    if (!wallet) return;

    cli.log(ui.info('About to create:'));
    ui.printRecord({
      Provider: cloud.name,
      Location: location.name,
      Plan: plan.name,
      OS: `${osTemplate.name} ${osVersion.name}`,
      Hostname: hostname,
      Wallet: wallet.name,
    });

    const {confirmed} = await inquirer.prompt<{confirmed: boolean}>({
      type: 'confirm',
      name: 'confirmed',
      message: 'This will start billing your wallet immediately. Create this cloud server?',
      default: false,
    });
    if (!confirmed) {
      cli.log(ui.info('Cancelled.'));
      return;
    }

    try {
      const {data} = await axios.post<ApiResponse>('cloudservers/create/', {
        cloud: cloud.value,
        cloud_location: location.value,
        hostname,
        cloud_plan: plan.value,
        cloud_template: osTemplate.name,
        cloud_template_version: osVersion.value,
        wallet: wallet.id,
        // Undocumented: this location's API response included a
        // datacenter disclaimer under `extra_data.description`, and
        // creation is rejected until it's echoed back as accepted. The
        // exact field name isn't in the OpenAPI schema — reverse-engineered
        // from the rejection message.
        ...(descriptionConfirmed === undefined ? {} : {confirm_description: descriptionConfirmed}),
      }, this.axiosConfig);

      if (data.success) {
        cli.log(ui.success(`Cloud server ${ui.value(hostname)} is being created.`));
        cli.log(ui.hint(`Check on it with ${ui.cmd('chabok cloudserver list')}`));
      } else {
        cli.log(ui.error(`Could not create the cloud server. ${data.message || 'Please try again in a moment.'}`));
      }
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to create cloud server.', {
        endpoint: 'cloudservers/create/',
        operation: 'Create Cloudserver'
      });
      cli.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, cli);
    }
  }

  /**
   * Fetches locations for `cloudId` and lets the user pick one. Some
   * locations (notably Iranian ones) come with a legal disclaimer under
   * `extra_data.description` that the user must read and accept before the
   * server can be created — this isn't documented in the OpenAPI schema at
   * all, only discovered by hitting the create endpoint's rejection message.
   */
  async pick_location(cloudId: string): Promise<undefined | {location: Choice; descriptionConfirmed: boolean | undefined}> {
    let data: unknown;
    try {
      ({data} = await axios.post<unknown>('cloudservers/locations/', {cloud_id: cloudId}, this.axiosConfig));
    } catch (error) {
      const errorInfo = handleApiError(error, 'Failed to fetch location options.', {
        endpoint: 'cloudservers/locations/',
        operation: 'Fetch location',
      });
      this.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, this);
      return undefined;
    }

    const records = extractRecords(data, ['locations']);
    if (records.length === 0) {
      this.log(ui.error('No location options are available.'));
      return undefined;
    }

    const choices: Choice[] = records.map((r) => ({value: String(r.id), name: `${r.city ?? r.region ?? r.id}${r.status ? ` (${r.status})` : ''}`}));
    let location: Choice | undefined = choices[0];
    if (choices.length > 1) {
      const {picked} = await inquirer.prompt<{picked: string}>({
        type: 'select',
        message: 'Select a location:',
        name: 'picked',
        choices,
      });
      location = choices.find((c) => c.value === picked);
    }
    if (!location) return undefined;

    const description = isObject(data) && typeof data.extra_data === 'object' && data.extra_data !== null && 'description' in data.extra_data && typeof (data.extra_data as {description: unknown}).description === 'string'
      ? stripHtml((data.extra_data as {description: string}).description)
      : undefined;

    if (!description) {
      return {location, descriptionConfirmed: undefined};
    }

    this.log(ui.info('This location comes with the following terms:'));
    this.log(description);
    const {confirmed} = await inquirer.prompt<{confirmed: boolean}>({
      type: 'confirm',
      name: 'confirmed',
      message: 'Do you accept these terms?',
      default: false,
    });
    if (!confirmed) {
      this.log(ui.info('Cancelled.'));
      return undefined;
    }

    return {location, descriptionConfirmed: true};
  }

  async pick_hostname(flagValue: string | undefined): Promise<string | undefined> {
    let hostname = flagValue;
    // Each retry depends on what the user typed (or the previous check's
    // rejection), so this loop is inherently sequential.
    /* eslint-disable no-await-in-loop */
    while (true) {
      if (!hostname) {
        ({hostname} = await inquirer.prompt<{hostname: string}>({
          type: 'input',
          name: 'hostname',
          message: 'Hostname:',
          validate(input: string) {
            return input.trim().length > 0 || 'Hostname cannot be empty';
          },
        }));
      }
      hostname = hostname.trim();

      try {
        const {data} = await axios.post<ApiResponse>('cloudservers/name-check/', {hostname}, this.axiosConfig);
        if (data.success) {
          return hostname;
        }
        this.log(ui.error(`${ui.value(hostname)} is not available. ${data.message || 'Choose a different hostname.'}`));
      } catch (error) {
        const errorInfo = handleApiError(error, 'Failed to check hostname.', {
          endpoint: 'cloudservers/name-check/',
          operation: 'Check Hostname'
        });
        this.log(ui.error(errorInfo.message));
        logErrorDetails(errorInfo, this);
        return undefined;
      }
      hostname = undefined;
    }
    /* eslint-enable no-await-in-loop */
  }

  /**
   * Fetches a list from `endpoint`, lets the user pick one, and returns its
   * {value, name}. `toChoice` defaults to a generic id/name mapper, but most
   * of these endpoints have a known shape (learned by hand against the live
   * API), so callers pass an explicit mapper for a clearer label. `value` is
   * whatever the create request needs (an id) — the choice list itself only
   * ever shows `name`.
   */
  async pick(
    label: string,
    method: 'get' | 'post',
    endpoint: string,
    body: Record<string, unknown> | undefined,
    wrapperKeys: string[],
    toChoice: (record: Record<string, unknown>) => Choice = (r) => ({value: String(r.id), name: String(r.name ?? r.id)}),
  ): Promise<Choice | undefined> {
    let records: Record<string, unknown>[];
    try {
      const {data} = method === 'get'
        ? await axios.get<unknown>(endpoint, this.axiosConfig)
        : await axios.post<unknown>(endpoint, body, this.axiosConfig);
      records = extractRecords(data, wrapperKeys);
    } catch (error) {
      const errorInfo = handleApiError(error, `Failed to fetch ${label} options.`, {
        endpoint,
        operation: `Fetch ${label}`,
      });
      this.log(ui.error(errorInfo.message));
      logErrorDetails(errorInfo, this);
      return undefined;
    }

    if (records.length === 0) {
      this.log(ui.error(`No ${label} options are available.`));
      return undefined;
    }

    const choices = records.map(toChoice);
    if (choices.length === 1) {
      return choices[0];
    }

    const {picked} = await inquirer.prompt<{picked: string}>({
      type: 'select',
      message: `Select a ${label}:`,
      name: 'picked',
      choices,
    });
    return choices.find((c) => c.value === picked);
  }
}
