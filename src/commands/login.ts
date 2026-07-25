import {Flags} from '@oclif/core'
import inquirer from 'inquirer';
import axios from "axios";
import * as ui from "../ui.js";
import {isObject, handleApiError, logErrorDetails} from "../helper.js";
import Command from "../base.js"
import type {LoginResponse, UserInfo} from "../types.js";

export default class Login extends Command {
  static description = 'sign in to your hub.chabokan.net account';

  static examples = [
    {
      description: 'Sign in interactively (prompts for email and password)',
      command: '<%= config.bin %> login',
    },
    {
      description: 'Sign in with an API token — the right choice for CI',
      command: '<%= config.bin %> login --token <your-api-token>',
    },
    {
      description: 'Pass the email up front and be prompted only for the password',
      command: '<%= config.bin %> login --email me@example.com',
    },
    {
      description: 'Add a second account (both stay signed in; switch with `account use`)',
      command: '<%= config.bin %> login --email other@example.com',
    },
  ];

  static flags = {
    ...Command.flags,
    // The API still calls this field "username", but it only accepts emails;
    // --email is accepted as an alias so the flag matches what users type.
    username: Flags.string({char: 'u', aliases: ['email'], description: 'your email address'}),
    password: Flags.string({char: 'p', description: 'your password (prompted for if omitted)'}),
    token: Flags.string({char: 't', description: 'API token, for non-interactive sign-in'}),
  };

  public async run(): Promise<void> {
    const {flags} = await this.parse(Login);
    const cli = this;
    await this.init_run();
    const config_json = await this.read_config();
    const body: {username?: string; password?: string} = {
      username: flags.username,
      password: flags.password
    };

    if (flags.token) {
      try {
        if (!this.axiosConfig.headers) {
          this.axiosConfig.headers = {};
        }
        this.axiosConfig.headers.Authorization = `Token ${flags.token}`;
        const {data} = await axios.get<UserInfo>("accounts/info/", this.axiosConfig);

        if (!isObject(config_json.users)) {
          config_json.users = {};
        }
        const {email} = data.user;
        config_json.users[email] = {
          token: flags.token
        };
        config_json.default_user = email;
        await this.write_config(config_json);
        cli.log(ui.success(`Signed in as ${ui.value(email)} using an API token.`));
        cli.log(ui.hint(`See what you can reach with ${ui.cmd('chabok service list')}`));
      } catch (error) {
        const errorInfo = handleApiError(error, 'That API token was not accepted.', {
          endpoint: 'accounts/info/',
          operation: 'Token Login'
        });
        cli.log(ui.error(errorInfo.message));
        cli.log(ui.hint('Generate a token from your account settings at https://hub.chabokan.net'));
        logErrorDetails(errorInfo, cli);
      }
    } else {
      if (!flags.username) {
        const {username} = await inquirer.prompt<{username: string}>({
          type: 'input',
          message: 'Email address:',
          name: 'username',
          validate(input: string) {
            if (input.length === 0) {
              return 'Email address cannot be empty';
            }
            // Basic email validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(input)) {
              return 'Please enter a valid email address';
            }
            return true;
          }
        });
        body.username = username;
      }
      if (!flags.password) {
        const {password} = await inquirer.prompt<{password: string}>({
          type: 'password',
          name: 'password',
          message: 'Password:',
          validate(input: string) {
            if (input.length === 0) {
              return 'Password cannot be empty';
            }
            return true;
          }
        });
        body.password = password;
      }
      
      if (!body.username || !body.password) {
        cli.log(ui.error('Both an email address and a password are required.'));
        return;
      }

      try {
        const {data} = await axios.post<LoginResponse>("accounts/login/", body, this.axiosConfig);
        if (data.success && data.token) {
          if (!isObject(config_json.users)) {
            config_json.users = {};
          }
          config_json.users[body.username] = {
            token: data.token
          };
          config_json.default_user = body.username;
          await this.write_config(config_json);
          cli.log(ui.success(`Signed in as ${ui.value(body.username)}.`));
          cli.log(ui.hint(`See what you can reach with ${ui.cmd('chabok service list')}`));
        } else {
          cli.log(ui.error('That email address and password did not match an account.'));
        }
      } catch (error) {
        const errorInfo = handleApiError(error, 'Sign-in failed. Check your credentials and try again.', {
          endpoint: 'accounts/login/',
          operation: 'Login'
        });
        cli.log(ui.error(errorInfo.message));
        logErrorDetails(errorInfo, cli);
      }
    }
  }
}
