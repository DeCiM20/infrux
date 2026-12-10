#!/bin/sh
ps -eo pid=,ppid=,user=,pcpu=,pmem=,etime=,comm=,args= --sort=-pcpu 2>/dev/null | awk '
{
  pid=$1; ppid=$2; user=$3; cpu=$4; mem=$5; etime=$6; comm=$7
  if (pid !~ /^[0-9]+$/ || pid <= 2 || ppid == 2) next
  if (comm ~ /^\[/ || comm == "ps" || comm == "awk" || comm == "sh") next
  cmd=""
  for (i=8; i<=NF; i++) cmd = cmd (i>8 ? " " : "") $i
  printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n", pid, ppid, user, cpu, mem, etime, comm, cmd
}' | while IFS="$(printf '\t')" read -r pid ppid user cpu mem etime comm cmd; do
  if [ -r "/proc/$pid/cgroup" ]; then
    cg=$(cat "/proc/$pid/cgroup" 2>/dev/null)
    case "$cg" in
      *docker*|*containerd*|*kubepods*|*lxc*|*libpod*) continue ;;
    esac
  fi
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$pid" "$ppid" "$user" "$cpu" "$mem" "$etime" "$comm" "$cmd"
done
