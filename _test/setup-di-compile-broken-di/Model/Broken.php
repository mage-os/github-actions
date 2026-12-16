<?php

declare(strict_types=1);

namespace MageOs\BrokenDi\Model;

class Broken
{
    public function __construct(private readonly MissingImplementation $dependency)
    {
    }
}
