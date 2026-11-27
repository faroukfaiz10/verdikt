import { type DynamicModule, Global, Module } from "@nestjs/common";
import { ConfigModule, type ConfigModuleOptions } from "@nestjs/config";
import {
  type CoreEnvironmentKey,
  validateCoreEnvironment,
} from "@repo/core/modules/config/config.config";
import { CoreConfigService } from "@repo/core/modules/config/config.service";

interface CoreConfigModuleOptions {
  requiredKeys?: CoreEnvironmentKey[];
  configOptions?: Partial<ConfigModuleOptions>;
}

@Global()
@Module({})
export class CoreConfigModule {
  public static forRoot(options: CoreConfigModuleOptions = {}): DynamicModule {
    const { requiredKeys = [], configOptions = {} } = options;
    return {
      module: CoreConfigModule,
      imports: [
        ConfigModule.forRoot({
          validate: (config) => validateCoreEnvironment(config, requiredKeys),
          isGlobal: true,
          ...configOptions,
        }),
      ],
      providers: [CoreConfigService],
      exports: [CoreConfigService],
    };
  }
}
