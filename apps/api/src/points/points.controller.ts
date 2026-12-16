import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { Allow, Caller, type Principal } from '../common/principal';
import { CalculateDto, RoundDto, SaveScoreDto, UpdateDto } from './dto';
import { PointsService } from './points.service';

const uuid = (v?: string): string | undefined => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);
const USERS = ['client', 'agent', 'admin', 'superadmin'] as const;

@ApiTags('Points') @ApiBearerAuth() @ApiSecurity('api-key') @ApiSecurity('oauth2')
@Controller({ path: 'points', version: '1' })
export class PointsController {
  constructor(private readonly points: PointsService) {}

  @Get('systems') @Allow({ roles: [...USERS] })
  @ApiOperation({ summary: 'The points calculators: questions, pass mark and top score of each country' })
  systems() { return this.points.systems(); }

  @Get('overview') @Allow({ roles: [...USERS] })
  @ApiOperation({ summary: 'Pass marks, recent rounds and saved scores', description: 'A student sees their own scores. An agent sees their students, staff everyone. studentId picks one student.' })
  @ApiQuery({ name: 'studentId', required: false })
  overview(@Caller() p: Principal, @Query('studentId') studentId?: string) { return this.points.overview(p, uuid(studentId)); }

  @Post('rounds') @Allow({ roles: ['admin', 'superadmin'] })
  @ApiOperation({ summary: 'Add an invitation round' })
  addRound(@Caller() p: Principal, @Body() dto: RoundDto) { return this.points.addRound(p, dto); }

  @Delete('rounds/:id') @Allow({ roles: ['admin', 'superadmin'] })
  @ApiOperation({ summary: 'Remove an invitation round, including sample rounds' })
  removeRound(@Caller() p: Principal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.points.removeRound(p, id); }

  @Post('updates') @Allow({ roles: ['admin', 'superadmin'] })
  @ApiOperation({ summary: 'Add a recent update for a country' })
  addUpdate(@Caller() p: Principal, @Body() dto: UpdateDto) { return this.points.addUpdate(p, dto); }

  @Delete('updates/:id') @Allow({ roles: ['admin', 'superadmin'] })
  @ApiOperation({ summary: 'Remove a recent update' })
  removeUpdate(@Caller() p: Principal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.points.removeUpdate(p, id); }

  @Post(':system/calculate') @Allow({ roles: [...USERS] })
  @ApiOperation({ summary: 'Work out a score without saving it' })
  calculate(@Param('system') system: string, @Body() dto: CalculateDto) { return this.points.calculate(system, dto.answers); }

  @Get(':system') @Allow({ roles: [...USERS] })
  @ApiOperation({ summary: 'The saved answers and score of a student' })
  @ApiQuery({ name: 'studentId', required: false })
  saved(@Caller() p: Principal, @Param('system') system: string, @Query('studentId') studentId?: string) { return this.points.saved(p, system, uuid(studentId)); }

  @Put(':system') @Allow({ roles: [...USERS] })
  @ApiOperation({ summary: 'Save the score of a student' })
  save(@Caller() p: Principal, @Param('system') system: string, @Body() dto: SaveScoreDto) { return this.points.save(p, system, dto.answers, dto.studentId); }
}
