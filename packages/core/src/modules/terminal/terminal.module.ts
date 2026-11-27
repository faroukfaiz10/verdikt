import { type DynamicModule, Module } from "@nestjs/common";
import { CoreScriptModule } from "@repo/core/modules/script/script.module";
import { CoreSessionModule } from "@repo/core/modules/session/session.module";
import { AttachTerminalCommandHandler } from "@repo/core/modules/terminal/commands/attach-terminal/attach-terminal.command-handler";
import { CloseTerminalCommandHandler } from "@repo/core/modules/terminal/commands/close-terminal/close-terminal.command-handler";
import { OpenTerminalCommandHandler } from "@repo/core/modules/terminal/commands/open-terminal/open-terminal.command-handler";
import { PasteIntoSessionCommandHandler } from "@repo/core/modules/terminal/commands/paste-into-session/paste-into-session.command-handler";
import { ResizeTerminalCommandHandler } from "@repo/core/modules/terminal/commands/resize-terminal/resize-terminal.command-handler";
import { SessionPasteService } from "@repo/core/modules/terminal/services/session-paste/session-paste.service";
import {
  DEFAULT_TERMINAL_TIMINGS,
  TERMINAL_TIMINGS,
  TerminalService,
  type TerminalTimings,
} from "@repo/core/modules/terminal/terminal.service";

export interface TerminalModuleOptions {
  timings?: Partial<TerminalTimings>;
}

@Module({})
export class CoreTerminalModule {
  public static forRoot({
    timings,
  }: TerminalModuleOptions = {}): DynamicModule {
    return {
      module: CoreTerminalModule,
      imports: [CoreScriptModule, CoreSessionModule],
      providers: [
        {
          provide: TERMINAL_TIMINGS,
          useValue: { ...DEFAULT_TERMINAL_TIMINGS, ...timings },
        },
        SessionPasteService,
        TerminalService,
        OpenTerminalCommandHandler,
        ResizeTerminalCommandHandler,
        AttachTerminalCommandHandler,
        CloseTerminalCommandHandler,
        PasteIntoSessionCommandHandler,
      ],
      exports: [TerminalService],
    };
  }
}
