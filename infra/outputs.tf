output "app_name" {
  value = aws_amplify_app.app.name
}

output "app_id" {
  value = aws_amplify_app.app.id
}

output "branch_name" {
  value = aws_amplify_branch.branch.branch_name
}

output "site_url" {
  value = "https://${aws_amplify_branch.branch.branch_name}.${aws_amplify_app.app.default_domain}"
}

# Creating the app doesn't start a build. Run this once after the first apply
# (later pushes to the branch build automatically).
output "first_build_command" {
  value = "aws amplify start-job --app-id ${aws_amplify_app.app.id} --branch-name ${aws_amplify_branch.branch.branch_name} --job-type RELEASE --region ${var.aws_region}"
}
