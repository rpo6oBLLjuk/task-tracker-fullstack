using System.Security.Claims;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskTracker_ASPnet.Data;
using TaskTracker_ASPnet.DTOs;
using TaskTracker_ASPnet.Entities;

namespace TaskTracker_ASPnet.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TasksController : ControllerBase
{
    private readonly AppDbContext _context;

    public TasksController(AppDbContext context)
    {
        _context = context;
    }

    private int CurrentUserId =>
        int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TaskItem>>> GetTasks(
        [FromQuery] string sortBy = "createdAt",
        [FromQuery] bool descending = true)
    {
        var tasks = _context.Tasks
            .Where(t => t.UserId == CurrentUserId);

        tasks = sortBy.ToLowerInvariant() switch
        {
            "priority" => descending
                ? tasks.OrderByDescending(t => t.Priority).ThenByDescending(t => t.CreatedAt)
                : tasks.OrderBy(t => t.Priority).ThenByDescending(t => t.CreatedAt),
            "duedate" => descending
                ? tasks.OrderByDescending(t => t.DueDate).ThenByDescending(t => t.CreatedAt)
                : tasks.OrderBy(t => t.DueDate).ThenByDescending(t => t.CreatedAt),
            "title" => descending
                ? tasks.OrderByDescending(t => t.Title).ThenByDescending(t => t.CreatedAt)
                : tasks.OrderBy(t => t.Title).ThenByDescending(t => t.CreatedAt),
            "createdat" => descending
                ? tasks.OrderByDescending(t => t.CreatedAt)
                : tasks.OrderBy(t => t.CreatedAt),
            _ => throw new ArgumentException("Допустимые значения sortBy: createdAt, priority, dueDate, title.", nameof(sortBy))
        };

        return await tasks.ToListAsync();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<TaskItem>> GetTask(int id)
    {
        var task = await _context.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.UserId == CurrentUserId);

        if (task is null)
            return NotFound($"Задача с ID {id} не найдена.");

        return task;
    }

    [HttpPost]
    public async Task<ActionResult<TaskItem>> CreateTask(CreateTaskDto dto)
    {
        var newTask = new TaskItem
        {
            Title = dto.Title,
            Description = dto.Description,
            IsCompleted = false,
            Priority = dto.Priority,
            DueDate = dto.DueDate,
            CreatedAt = dto.CreatedAt ?? DateTime.UtcNow,
            UserId = CurrentUserId
        };

        _context.Tasks.Add(newTask);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetTask), new { id = newTask.Id }, newTask);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<TaskItem>> UpdateTask(int id, UpdateTaskDto dto)
    {
        var task = await _context.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.UserId == CurrentUserId);

        if (task is null)
            return NotFound($"Задача с ID {id} не найдена.");

        task.Title = dto.Title;
        task.Description = dto.Description;
        task.IsCompleted = dto.IsCompleted;
        task.Priority = dto.Priority ?? task.Priority;
        task.DueDate = dto.DueDate;

        if (dto.CreatedAt.HasValue)
            task.CreatedAt = dto.CreatedAt.Value;

        await _context.SaveChangesAsync();

        return Ok(task);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteTask(int id)
    {
        var task = await _context.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.UserId == CurrentUserId);

        if (task is null)
            return NotFound($"Задача с ID {id} не найдена.");

        _context.Tasks.Remove(task);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
