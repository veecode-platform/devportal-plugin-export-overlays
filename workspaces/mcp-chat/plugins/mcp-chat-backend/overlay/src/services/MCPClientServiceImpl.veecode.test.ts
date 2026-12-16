/*
 * VeeCode: covers what the overlay adds to the upstream MCPClientServiceImpl.
 */
import { mockServices } from '@backstage/backend-test-utils';
import { MCPClientServiceImpl } from './MCPClientServiceImpl';
import { MCPServerType } from '../types';

jest.mock('@modelcontextprotocol/sdk/client/index.js');
jest.mock('@modelcontextprotocol/sdk/client/streamableHttp.js');
jest.mock('@modelcontextprotocol/sdk/client/stdio.js');
jest.mock('../providers/provider-factory');
jest.mock('../utils');

const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const {
  StreamableHTTPClientTransport,
} = require('@modelcontextprotocol/sdk/client/streamableHttp.js');
const providerFactory = require('../providers/provider-factory');
const utils = require('../utils');

const internalServer = {
  id: 'internal',
  name: 'internal',
  type: MCPServerType.STREAMABLE_HTTP,
  url: 'http://localhost:7007/api/mcp-actions/v1',
  disabledTools: ['forbidden'],
};
const credentials: any = {
  $$type: '@backstage/BackstageCredentials',
  principal: { type: 'user', userEntityRef: 'user:default/ana' },
};
const toolCall = {
  id: 'call_1',
  type: 'function',
  function: { name: 'allowed', arguments: '{}' },
};

describe('MCPClientServiceImpl VeeCode overlay', () => {
  let sendMessage: jest.Mock;
  let listTools: jest.Mock;
  let auth: any;

  const create = () =>
    new MCPClientServiceImpl({
      logger: mockServices.logger.mock(),
      config: mockServices.rootConfig({
        data: { mcpChat: { toolCallTimeout: 1234 } },
      }),
      auth,
    });

  const sentAuthorizations = () =>
    StreamableHTTPClientTransport.mock.calls.map(
      (call: any[]) => call[1]?.requestInit?.headers?.Authorization,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    sendMessage = jest.fn();
    listTools = jest.fn().mockResolvedValue({
      tools: [
        { name: 'allowed', inputSchema: {} },
        { name: 'forbidden', inputSchema: {} },
      ],
    });
    auth = {
      getOwnServiceCredentials: jest.fn().mockResolvedValue({}),
      getPluginRequestToken: jest
        .fn()
        .mockResolvedValue({ token: 'service-token' }),
      getLimitedUserToken: jest.fn().mockResolvedValue({ token: 'ana-token' }),
    };
    providerFactory.getProviderConfig.mockReturnValue({
      type: 'openai',
      model: 'gpt-4',
    });
    providerFactory.ProviderFactory.createProvider.mockReturnValue({
      sendMessage,
    });
    utils.loadServerConfigs.mockReturnValue([internalServer]);
    utils.executeToolCall.mockResolvedValue({ id: 'call_1', result: 'ok' });
    Client.mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
      listTools,
    }));
  });

  afterEach(() => jest.useRealTimers());

  it('calls the internal server with the token of the user who asked', async () => {
    const service = create();
    await service.initializeMCPServers();
    expect(sentAuthorizations()).toEqual(['Bearer service-token']);

    sendMessage
      .mockResolvedValueOnce({
        choices: [{ message: { role: 'assistant', tool_calls: [toolCall] } }],
      })
      .mockResolvedValueOnce({
        choices: [{ message: { role: 'assistant', content: 'done' } }],
      });
    const result = await service.processQuery(
      [{ role: 'user', content: 'hi' }],
      undefined,
      credentials,
    );

    expect(result.reply).toBe('done');
    expect(auth.getLimitedUserToken).toHaveBeenCalledWith(credentials);
    expect(sentAuthorizations()).toEqual([
      'Bearer service-token',
      'Bearer ana-token',
    ]);
    expect(utils.executeToolCall.mock.calls[0][3]).toBe(1234);
  });

  it('refuses the internal server when the request has no credentials', async () => {
    const service = create();
    await service.initializeMCPServers();
    await expect(
      service.processQuery([{ role: 'user', content: 'hi' }]),
    ).rejects.toThrow('Missing request credentials');
    expect(sendMessage).not.toHaveBeenCalled();
    expect(utils.executeToolCall).not.toHaveBeenCalled();
  });

  it('keeps disabledTools out when the server only connects on a retry', async () => {
    jest.useFakeTimers();
    listTools.mockRejectedValueOnce(new Error('not ready'));
    const service = create();
    await service.initializeMCPServers();
    expect(service.getAvailableTools()).toEqual([]);

    await jest.advanceTimersByTimeAsync(5000);
    expect(service.getAvailableTools().map(t => t.function.name)).toEqual([
      'allowed',
    ]);
  });
});
