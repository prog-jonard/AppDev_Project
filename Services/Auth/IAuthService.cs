using BaonWise.Models.Auth;
using BaonWise.Models.Entities;

namespace BaonWise.Services.Auth;

public interface IAuthService
{
    Task<ServiceResult<User>> RegisterAsync(RegisterRequest request);
    Task<ServiceResult<User>> LoginAsync(LoginRequest request);
    Task<ServiceResult<User>> UpdateProfileAsync(Guid userId, UpdateProfileRequest request);
}
