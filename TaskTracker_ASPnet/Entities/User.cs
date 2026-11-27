namespace TaskTracker_ASPnet.Entities;

public class User
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public List<TaskItem> Tasks { get; set; } = new();
}
