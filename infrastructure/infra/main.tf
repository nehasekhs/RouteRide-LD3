resource "aws_vpc" "routeride" {
  cidr_block           = "10.20.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = "routeride-vpc", Project = "RouteRide" }
}

resource "aws_internet_gateway" "routeride" {
  vpc_id = aws_vpc.routeride.id
  tags   = { Name = "routeride-igw", Project = "RouteRide" }
}

resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.routeride.id
  cidr_block              = "10.20.1.0/24"
  map_public_ip_on_launch = true
  tags                    = { Name = "routeride-public-subnet", Project = "RouteRide" }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.routeride.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.routeride.id
  }

  tags = { Name = "routeride-public-route", Project = "RouteRide" }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

resource "aws_security_group" "routeride" {
  name        = "routeride-web"
  description = "Approved RouteRide web access"
  vpc_id      = aws_vpc.routeride.id

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = [var.client_cidr]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "routeride-web-sg", Project = "RouteRide" }
}

data "aws_ami" "amazon_linux" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

resource "aws_instance" "routeride" {

  ami                         = data.aws_ami.amazon_linux.id
  instance_type               = var.instance_type
  subnet_id                   = aws_subnet.public.id
  vpc_security_group_ids      = [aws_security_group.routeride.id]
  associate_public_ip_address = true

  iam_instance_profile = "c2c-routeride-ec2"

  # Automatically configure the EC2 instance
  user_data = file("${path.module}/user_data.sh")

  # Recreate the instance when bootstrap code changes
  user_data_replace_on_change = true

  # Ensure internet routing exists before EC2 initializes
  depends_on = [
    aws_route_table_association.public
  ]

  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 20
    encrypted             = true
    delete_on_termination = true
  }

  tags = {
    Name    = "routeride-v1"
    Project = "RouteRide"
  }
}
