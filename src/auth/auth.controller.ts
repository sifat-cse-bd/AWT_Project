import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dtos/login.dto.js';
import { RegisterMemberDto } from './dtos/register-member.dto.js';
import { GoogleLoginDto } from './dtos/google-login.dto.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from './decorators/public.decorator.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({
    summary: 'Login with userId and password',
    description:
      'Works for normal users and the environment-seeded admin account.',
  })
  @ApiResponse({
    status: 201,
    description: 'Access token issued successfully.',
  })
  @ApiResponse({ status: 401, description: 'Invalid userId or password.' })
  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto): Promise<{ accessToken: string }> {
    return this.authService.login(dto.userId, dto.password);
  }

  @ApiOperation({ summary: 'Register a member with email and password' })
  @ApiResponse({ status: 201, description: 'Member registered and signed in.' })
  @ApiResponse({
    status: 400,
    description: 'Invalid member or guardian details.',
  })
  @ApiResponse({ status: 409, description: 'Email already exists.' })
  @Public()
  @Post('register')
  registerMember(@Body() dto: RegisterMemberDto) {
    return this.authService.registerMember(dto);
  }

  @ApiOperation({
    summary: 'Sign in or register with a Google ID token',
    description:
      'First-time sign-in also needs member type and date of birth. Google tokens are verified on the server.',
  })
  @ApiResponse({ status: 200, description: 'Google sign-in succeeded.' })
  @ApiResponse({ status: 401, description: 'Google ID token is invalid.' })
  @Public()
  @Post('google')
  @HttpCode(HttpStatus.OK)
  loginWithGoogle(@Body() dto: GoogleLoginDto) {
    return this.authService.loginWithGoogle(dto);
  }
}
