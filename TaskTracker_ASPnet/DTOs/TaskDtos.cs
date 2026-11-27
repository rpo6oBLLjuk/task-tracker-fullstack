using System.ComponentModel.DataAnnotations;
using TaskTracker_ASPnet.Entities;

namespace TaskTracker_ASPnet.DTOs;

public record CreateTaskDto(
    [Required] string Title,
    string? Description,
    TaskPriority Priority = TaskPriority.Low,
    DateTime? DueDate = null,
    DateTime? CreatedAt = null);

public record UpdateTaskDto(
    [Required] string Title,
    string? Description,
    bool IsCompleted,
    TaskPriority? Priority = null,
    DateTime? DueDate = null,
    DateTime? CreatedAt = null);
