using System.ComponentModel.DataAnnotations;

namespace TaskTracker_ASPnet.DTOs;

public record AuthDto([Required] string Username, [Required] string Password);
